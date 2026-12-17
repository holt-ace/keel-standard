import "dotenv/config";
import express from "express";
import { createServer as createViteServer } from "vite";
import nodemailer from "nodemailer";
import path from "path";
import { GoogleGenAI } from "@google/genai";

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // API routes FIRST
  app.get("/api/health", (req, res) => {
    res.json({ status: "ok" });
  });

  app.post("/api/estimate", async (req, res) => {
    try {
      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey) {
        console.error("GEMINI_API_KEY is not configured on the server.");
        return res.status(500).json({
          error:
            "Unable to generate estimate: server API key is not configured. Please check Settings > Secrets.",
        });
      }

      if (!req.body || typeof req.body !== "object" || Array.isArray(req.body)) {
        return res.status(400).json({ error: "Invalid request payload." });
      }

      const rawDeparturePort = req.body.departurePort;
      const rawDestinationPort = req.body.destinationPort;
      const rawVesselLength = req.body.vesselLength;
      const rawVesselType = req.body.vesselType;
      const rawDepartureDate = req.body.departureDate;
      const rawArrivalDate = req.body.arrivalDate;

      const sanitizeField = (val: unknown, maxLen: number): string | null => {
        if (typeof val !== "string") return null;
        const trimmed = val.trim();
        if (!trimmed || trimmed.length > maxLen) return null;
        return trimmed;
      };

      const sanitizeOptionalDate = (val: unknown): string => {
        if (typeof val !== "string") return "";
        const trimmed = val.trim();
        if (!trimmed || trimmed.length > 40) return "";
        return trimmed;
      };

      const departurePort = sanitizeField(rawDeparturePort, 200);
      const destinationPort = sanitizeField(rawDestinationPort, 200);
      const vesselLength = sanitizeField(rawVesselLength, 100);
      const vesselType = sanitizeField(rawVesselType, 100);

      if (!departurePort || !destinationPort || !vesselLength || !vesselType) {
        return res.status(400).json({
          error:
            "Please provide valid Vessel Length, Vessel Type, Departure Port, and Destination Port.",
        });
      }

      const departureDate = sanitizeOptionalDate(rawDepartureDate);
      const arrivalDate = sanitizeOptionalDate(rawArrivalDate);

      let dateString = "";
      if (departureDate && arrivalDate) {
        dateString = `Target Dates: ${departureDate} to ${arrivalDate}`;
      }

      const prompt = `You are a marine logistics estimator for Keel Standard Maritime.
Calculate voyage details for:
Vessel: ${vesselLength} ${vesselType}
From: ${departurePort}
To: ${destinationPort}
${dateString}

Route Rules:
- Assume an average transit speed of 6 knots (144 NM per 24-hour day) for all calculations.
- Set 'isOffshore' to true if the route is an ocean crossing or >300 NM.

Respond with a JSON object containing:
- nauticalMiles: estimated nautical miles
- estimatedDays: calculate based on total nautical miles divided by 144 NM/day (round up to the nearest whole day).
- routeNotes: brief 2-3 sentence summary of the route and expected conditions.
- isOffshore: boolean indicating if the route is an extended offshore routing or ocean crossing.
- departurePortFull: The full, formal geographical name of the departure port (e.g., 'Miami, FL, USA')
- destinationPortFull: The full, formal geographical name of the destination port (e.g., 'San Diego, CA, USA')`;

      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: { headers: { "User-Agent": "aistudio-build" } },
      });

      const interaction = await ai.interactions.create({
        model: "gemini-3.1-pro-preview",
        input: prompt,
        store: false,
        generation_config: {
          thinking_level: "high",
        },
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: {
            type: "object",
            properties: {
              nauticalMiles: { type: "number" },
              estimatedDays: { type: "number" },
              routeNotes: { type: "string" },
              isOffshore: { type: "boolean" },
              departurePortFull: { type: "string" },
              destinationPortFull: { type: "string" },
            },
            required: [
              "nauticalMiles",
              "estimatedDays",
              "routeNotes",
              "isOffshore",
              "departurePortFull",
              "destinationPortFull",
            ],
          },
        },
      });

      const text = interaction.output_text?.trim() || "{}";
      const data = JSON.parse(text);

      const estimatedDays =
        typeof data.estimatedDays === "number" && data.estimatedDays > 0
          ? data.estimatedDays
          : 1;
      const isOffshore = Boolean(data.isOffshore);
      const dayRate = isOffshore ? 1000 : 600;
      const totalFees = estimatedDays * dayRate;

      return res.json({
        nauticalMiles: Number(data.nauticalMiles) || 0,
        estimatedDays,
        routeNotes:
          typeof data.routeNotes === "string" ? data.routeNotes : "",
        isOffshore,
        departurePortFull:
          typeof data.departurePortFull === "string"
            ? data.departurePortFull
            : departurePort,
        destinationPortFull:
          typeof data.destinationPortFull === "string"
            ? data.destinationPortFull
            : destinationPort,
        totalFees,
      });
    } catch (error: any) {
      console.error("Error generating estimate:", error);
      const status =
        typeof error?.status === "number" &&
        error.status >= 400 &&
        error.status < 600
          ? error.status
          : 500;
      return res.status(status).json({
        error: "Failed to generate estimate. Please try again.",
      });
    }
  });

  app.post("/api/book", async (req, res) => {
    try {
      const bookingData = req.body;
      const type = bookingData.type || 'estimate'; // 'estimate', 'inquiry', 'partnership'

      // Configure nodemailer transporter
      // The user needs to provide SMTP credentials via environment variables
      const port = parseInt(process.env.SMTP_PORT || "587");
      const transporter = nodemailer.createTransport({
        host: process.env.SMTP_HOST || "smtp.gmail.com",
        port: port,
        secure: port === 465, // true for 465, false for other ports (587 uses STARTTLS)
        auth: {
          user: process.env.SMTP_USER,
          pass: process.env.SMTP_PASS,
        },
        connectionTimeout: 10000, // 10 seconds
        greetingTimeout: 10000,
        socketTimeout: 10000,
        family: 4, // Force IPv4 to prevent IPv6 timeout hangs (common with Node 18+ and some SMTP servers)
      } as any);

      let subject = "";
      let bodyText = "";
      let htmlBody = "";
      const submittedAt = new Date().toLocaleString("en-US", { 
        timeZone: "America/Los_Angeles", 
        dateStyle: "full", 
        timeStyle: "long" 
      });

      if (type === 'inquiry' || type === 'partnership') {
        const title = type === 'partnership' ? 'Partnership Inquiry' : 'General Inquiry';
        subject = `${title}: ${bookingData.clientName}`;
        
        bodyText = `NEW ${title.toUpperCase()}\n`;
        bodyText += `=================================================\n`;
        bodyText += `Submitted At: ${submittedAt} (Pacific Time)\n\n`;
        bodyText += `[ CLIENT DETAILS ]\n`;
        bodyText += `-------------------------------------------------\n`;
        bodyText += `Name:  ${bookingData.clientName}\nEmail: ${bookingData.clientEmail}\nPhone: ${bookingData.clientPhone}\n\n`;
        
        if (type === 'partnership') {
          bodyText += `Company: ${bookingData.companyName || 'Not specified'}\n\n`;
        }
        
        bodyText += `[ MESSAGE ]\n`;
        bodyText += `-------------------------------------------------\n`;
        bodyText += `${bookingData.message || 'No message provided.'}\n\n`;
        bodyText += `=================================================\n`;

        htmlBody = `
        <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; max-width: 650px; margin: 0 auto; background-color: #f8fafc; padding: 20px; border-radius: 8px;">
          <div style="background-color: #0f172a; padding: 30px 24px; border-radius: 8px 8px 0 0; text-align: center;">
            <h1 style="color: #ffffff; margin: 0; font-size: 26px; font-weight: 600; letter-spacing: 0.5px;">New ${title}</h1>
            <p style="color: #94a3b8; margin: 10px 0 0 0; font-size: 15px;">${bookingData.clientName}</p>
            <p style="color: #64748b; margin: 8px 0 0 0; font-size: 13px;">Submitted: ${submittedAt} (PT)</p>
          </div>
          
          <div style="background-color: #ffffff; padding: 32px 24px; border-radius: 0 0 8px 8px; border: 1px solid #e2e8f0; border-top: none;">
            
            <h2 style="color: #0f172a; font-size: 18px; border-bottom: 2px solid #e2e8f0; padding-bottom: 10px; margin-top: 0; margin-bottom: 16px;">Client Details</h2>
            <table style="width: 100%; border-collapse: collapse; margin-bottom: 32px; font-size: 15px;">
              <tr style="border-bottom: 1px solid #f1f5f9;"><td style="padding: 12px 8px; color: #64748b; width: 160px;">Name</td><td style="padding: 12px 8px; color: #0f172a; font-weight: 500;">${bookingData.clientName}</td></tr>
              <tr style="border-bottom: 1px solid #f1f5f9;"><td style="padding: 12px 8px; color: #64748b;">Email</td><td style="padding: 12px 8px; color: #0f172a; font-weight: 500;"><a href="mailto:${bookingData.clientEmail}" style="color: #2563eb; text-decoration: none;">${bookingData.clientEmail}</a></td></tr>
              <tr><td style="padding: 12px 8px; color: #64748b;">Phone</td><td style="padding: 12px 8px; color: #0f172a; font-weight: 500;">${bookingData.clientPhone}</td></tr>
              ${type === 'partnership' ? `<tr style="border-top: 1px solid #f1f5f9;"><td style="padding: 12px 8px; color: #64748b;">Company</td><td style="padding: 12px 8px; color: #0f172a; font-weight: 500;">${bookingData.companyName || 'Not specified'}</td></tr>` : ''}
            </table>

            <h2 style="color: #0f172a; font-size: 18px; border-bottom: 2px solid #e2e8f0; padding-bottom: 10px; margin-bottom: 16px;">Message</h2>
            <div style="background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 6px; padding: 16px; color: #334155; font-size: 15px; line-height: 1.6; white-space: pre-wrap;">${bookingData.message || 'No message provided.'}</div>

            <div style="margin-top: 40px; padding-top: 20px; border-top: 1px solid #e2e8f0; text-align: center; color: #94a3b8; font-size: 13px;">
              <p>This inquiry was generated via the Keel Standard booking portal.</p>
            </div>
          </div>
        </div>
        `;
      } else {
        // Estimate type (default)
        subject = `Voyage Commissioning Inquiry: ${bookingData.vesselName} - ${bookingData.clientName}`;
        
        bodyText = `NEW VOYAGE COMMISSIONING INQUIRY\n`;
        bodyText += `=================================================\n`;
        bodyText += `Submitted At: ${submittedAt} (Pacific Time)\n\n`;
        
        bodyText += `[ CLIENT DETAILS ]\n`;
        bodyText += `-------------------------------------------------\n`;
        bodyText += `Name:  ${bookingData.clientName}\nEmail: ${bookingData.clientEmail}\nPhone: ${bookingData.clientPhone}\n\n`;
        
        bodyText += `[ VESSEL DETAILS ]\n`;
        bodyText += `-------------------------------------------------\n`;
        bodyText += `Name:         ${bookingData.vesselName}\n`;
        bodyText += `Type:         ${bookingData.vesselLength} ${bookingData.vesselType}\n`;
        bodyText += `Make/Model:   ${bookingData.vesselMake || 'Not specified'}\n`;
        bodyText += `Registration: ${bookingData.vesselReg || 'Not specified'}\n\n`;
        
        bodyText += `[ VOYAGE SCOPE ]\n`;
        bodyText += `-------------------------------------------------\n`;
        bodyText += `From:         ${bookingData.departurePort}\n`;
        bodyText += `To:           ${bookingData.destinationPort}\n`;
        bodyText += `Target Dates: ${bookingData.departureDate || 'TBD'} to ${bookingData.arrivalDate || 'TBD'}\n\n`;
        
        if (bookingData.estimateData) {
          bodyText += `[ AI PRELIMINARY ESTIMATE ]\n`;
          bodyText += `-------------------------------------------------\n`;
          bodyText += `Distance:           ${bookingData.estimateData.nauticalMiles} NM\n`;
          bodyText += `Est. Days Underway: ${bookingData.estimateData.estimatedDays} Days\n`;
          bodyText += `Crew Needed:        ${bookingData.estimateData.crewNeeded} Mates\n`;
          bodyText += `Est. Labor Fees:    $${bookingData.estimateData.totalFees.toLocaleString()}\n`;
          bodyText += `Est. Flight Costs:  $${bookingData.estimateData.estimatedFlightCost.toLocaleString()}\n`;
          bodyText += `Offshore Routing:   ${bookingData.estimateData.isOffshore ? 'Yes (>300 NM)' : 'No (Coastal)'}\n\n`;
        }
        
        bodyText += `[ VESSEL READINESS STATUS ]\n`;
        bodyText += `-------------------------------------------------\n`;
        bodyText += `Radar:           ${bookingData.readiness.gearRadar ? '✓ Operational' : '⚠ Needs Attention'}\n`;
        bodyText += `Autopilot:       ${bookingData.readiness.gearAutopilot ? '✓ Operational' : '⚠ Needs Attention'}\n`;
        bodyText += `EPIRB:           ${bookingData.readiness.gearEpirb ? '✓ Operational' : '❌ Needs Attention (CRITICAL)'}\n`;
        bodyText += `Life Raft:       ${bookingData.readiness.gearLifeRaft ? '✓ In Service' : '❌ Needs Attention (CRITICAL)'}\n`;
        bodyText += `Spare Filters:   ${bookingData.readiness.gearSpareFilters ? '✓ Onboard' : '⚠ Needs Attention'}\n`;
        bodyText += `Spare Impellers: ${bookingData.readiness.gearSpareImpellers ? '✓ Onboard' : '❌ Needs Attention (CRITICAL)'}\n\n`;
        
        bodyText += `[ TERMS & CONDITIONS ]\n`;
        bodyText += `-------------------------------------------------\n`;
        bodyText += `Accepted 50% Deposit Term: ${bookingData.termsAccepted ? '✓ Yes' : '❌ No'}\n\n`;

        bodyText += `=================================================\n`;
        bodyText += `Please review the above details to provide a final, binding quote.\n`;

        htmlBody = `
        <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; max-width: 650px; margin: 0 auto; background-color: #f8fafc; padding: 20px; border-radius: 8px;">
          <div style="background-color: #0f172a; padding: 30px 24px; border-radius: 8px 8px 0 0; text-align: center;">
            <h1 style="color: #ffffff; margin: 0; font-size: 26px; font-weight: 600; letter-spacing: 0.5px;">New Voyage Inquiry</h1>
            <p style="color: #94a3b8; margin: 10px 0 0 0; font-size: 15px;">${bookingData.vesselName} - ${bookingData.clientName}</p>
            <p style="color: #64748b; margin: 8px 0 0 0; font-size: 13px;">Submitted: ${submittedAt} (PT)</p>
          </div>
          
          <div style="background-color: #ffffff; padding: 32px 24px; border-radius: 0 0 8px 8px; border: 1px solid #e2e8f0; border-top: none;">
            
            <h2 style="color: #0f172a; font-size: 18px; border-bottom: 2px solid #e2e8f0; padding-bottom: 10px; margin-top: 0; margin-bottom: 16px;">Client Details</h2>
            <table style="width: 100%; border-collapse: collapse; margin-bottom: 32px; font-size: 15px;">
              <tr style="border-bottom: 1px solid #f1f5f9;"><td style="padding: 12px 8px; color: #64748b; width: 160px;">Name</td><td style="padding: 12px 8px; color: #0f172a; font-weight: 500;">${bookingData.clientName}</td></tr>
              <tr style="border-bottom: 1px solid #f1f5f9;"><td style="padding: 12px 8px; color: #64748b;">Email</td><td style="padding: 12px 8px; color: #0f172a; font-weight: 500;"><a href="mailto:${bookingData.clientEmail}" style="color: #2563eb; text-decoration: none;">${bookingData.clientEmail}</a></td></tr>
              <tr><td style="padding: 12px 8px; color: #64748b;">Phone</td><td style="padding: 12px 8px; color: #0f172a; font-weight: 500;">${bookingData.clientPhone}</td></tr>
            </table>

            <h2 style="color: #0f172a; font-size: 18px; border-bottom: 2px solid #e2e8f0; padding-bottom: 10px; margin-bottom: 16px;">Vessel Details</h2>
            <table style="width: 100%; border-collapse: collapse; margin-bottom: 32px; font-size: 15px;">
              <tr style="border-bottom: 1px solid #f1f5f9;"><td style="padding: 12px 8px; color: #64748b; width: 160px;">Name</td><td style="padding: 12px 8px; color: #0f172a; font-weight: 500;">${bookingData.vesselName}</td></tr>
              <tr style="border-bottom: 1px solid #f1f5f9;"><td style="padding: 12px 8px; color: #64748b;">Type</td><td style="padding: 12px 8px; color: #0f172a; font-weight: 500;">${bookingData.vesselLength} ${bookingData.vesselType}</td></tr>
              <tr style="border-bottom: 1px solid #f1f5f9;"><td style="padding: 12px 8px; color: #64748b;">Make/Model</td><td style="padding: 12px 8px; color: #0f172a; font-weight: 500;">${bookingData.vesselMake || 'Not specified'}</td></tr>
              <tr><td style="padding: 12px 8px; color: #64748b;">Registration</td><td style="padding: 12px 8px; color: #0f172a; font-weight: 500;">${bookingData.vesselReg || 'Not specified'}</td></tr>
            </table>

            <h2 style="color: #0f172a; font-size: 18px; border-bottom: 2px solid #e2e8f0; padding-bottom: 10px; margin-bottom: 16px;">Voyage Scope</h2>
            <table style="width: 100%; border-collapse: collapse; margin-bottom: 32px; font-size: 15px;">
              <tr style="border-bottom: 1px solid #f1f5f9;"><td style="padding: 12px 8px; color: #64748b; width: 160px;">Departure Port</td><td style="padding: 12px 8px; color: #0f172a; font-weight: 500;">${bookingData.departurePort}</td></tr>
              <tr style="border-bottom: 1px solid #f1f5f9;"><td style="padding: 12px 8px; color: #64748b;">Destination Port</td><td style="padding: 12px 8px; color: #0f172a; font-weight: 500;">${bookingData.destinationPort}</td></tr>
              <tr><td style="padding: 12px 8px; color: #64748b;">Target Dates</td><td style="padding: 12px 8px; color: #0f172a; font-weight: 500;">${bookingData.departureDate || 'TBD'} to ${bookingData.arrivalDate || 'TBD'}</td></tr>
            </table>

            ${bookingData.estimateData ? `
            <div style="background-color: #f8fafc; border: 1px solid #cbd5e1; border-radius: 8px; padding: 20px; margin-bottom: 32px;">
              <h2 style="color: #0f172a; font-size: 18px; margin-top: 0; margin-bottom: 16px; display: flex; align-items: center;">
                <span style="background-color: #2563eb; color: white; padding: 4px 8px; border-radius: 4px; font-size: 12px; margin-right: 10px; font-weight: bold;">AI ESTIMATE</span>
                Preliminary Calculation
              </h2>
              <table style="width: 100%; border-collapse: collapse; font-size: 15px;">
                <tr style="border-bottom: 1px solid #e2e8f0;"><td style="padding: 10px 8px; color: #475569; width: 160px;">Distance</td><td style="padding: 10px 8px; color: #0f172a; font-weight: 600;">${bookingData.estimateData.nauticalMiles} NM</td></tr>
                <tr style="border-bottom: 1px solid #e2e8f0;"><td style="padding: 10px 8px; color: #475569;">Est. Days</td><td style="padding: 10px 8px; color: #0f172a; font-weight: 600;">${bookingData.estimateData.estimatedDays} Days</td></tr>
                <tr style="border-bottom: 1px solid #e2e8f0;"><td style="padding: 10px 8px; color: #475569;">Crew Needed</td><td style="padding: 10px 8px; color: #0f172a; font-weight: 600;">${bookingData.estimateData.crewNeeded} Mates</td></tr>
                <tr style="border-bottom: 1px solid #e2e8f0;"><td style="padding: 10px 8px; color: #475569;">Est. Labor Fees</td><td style="padding: 10px 8px; color: #0f172a; font-weight: 600;">$${bookingData.estimateData.totalFees.toLocaleString()}</td></tr>
                <tr style="border-bottom: 1px solid #e2e8f0;"><td style="padding: 10px 8px; color: #475569;">Est. Flight Costs</td><td style="padding: 10px 8px; color: #0f172a; font-weight: 600;">$${bookingData.estimateData.estimatedFlightCost.toLocaleString()}</td></tr>
                <tr><td style="padding: 10px 8px; color: #475569;">Offshore Routing</td><td style="padding: 10px 8px; color: #0f172a; font-weight: 600;">${bookingData.estimateData.isOffshore ? 'Yes (>300 NM)' : 'No (Coastal)'}</td></tr>
              </table>
            </div>
            ` : ''}

            <h2 style="color: #0f172a; font-size: 18px; border-bottom: 2px solid #e2e8f0; padding-bottom: 10px; margin-bottom: 16px;">Vessel Readiness Status</h2>
            <table style="width: 100%; border-collapse: collapse; margin-bottom: 32px; font-size: 15px;">
              <tr style="border-bottom: 1px solid #f1f5f9;"><td style="padding: 12px 8px; color: #64748b; width: 160px;">Radar</td><td style="padding: 12px 8px; font-weight: 600; color: ${bookingData.readiness.gearRadar ? '#16a34a' : '#ea580c'};">${bookingData.readiness.gearRadar ? '✓ Operational' : '⚠ Needs Attention'}</td></tr>
              <tr style="border-bottom: 1px solid #f1f5f9;"><td style="padding: 12px 8px; color: #64748b;">Autopilot</td><td style="padding: 12px 8px; font-weight: 600; color: ${bookingData.readiness.gearAutopilot ? '#16a34a' : '#ea580c'};">${bookingData.readiness.gearAutopilot ? '✓ Operational' : '⚠ Needs Attention'}</td></tr>
              <tr style="border-bottom: 1px solid #f1f5f9;"><td style="padding: 12px 8px; color: #64748b;">EPIRB</td><td style="padding: 12px 8px; font-weight: 600; color: ${bookingData.readiness.gearEpirb ? '#16a34a' : '#dc2626'};">${bookingData.readiness.gearEpirb ? '✓ Operational' : '❌ Needs Attention (CRITICAL)'}</td></tr>
              <tr style="border-bottom: 1px solid #f1f5f9;"><td style="padding: 12px 8px; color: #64748b;">Life Raft</td><td style="padding: 12px 8px; font-weight: 600; color: ${bookingData.readiness.gearLifeRaft ? '#16a34a' : '#dc2626'};">${bookingData.readiness.gearLifeRaft ? '✓ In Service' : '❌ Needs Attention (CRITICAL)'}</td></tr>
              <tr style="border-bottom: 1px solid #f1f5f9;"><td style="padding: 12px 8px; color: #64748b;">Spare Filters</td><td style="padding: 12px 8px; font-weight: 600; color: ${bookingData.readiness.gearSpareFilters ? '#16a34a' : '#ea580c'};">${bookingData.readiness.gearSpareFilters ? '✓ Onboard' : '⚠ Needs Attention'}</td></tr>
              <tr><td style="padding: 12px 8px; color: #64748b;">Spare Impellers</td><td style="padding: 12px 8px; font-weight: 600; color: ${bookingData.readiness.gearSpareImpellers ? '#16a34a' : '#dc2626'};">${bookingData.readiness.gearSpareImpellers ? '✓ Onboard' : '❌ Needs Attention (CRITICAL)'}</td></tr>
            </table>

            <div style="background-color: ${bookingData.termsAccepted ? '#f0fdf4' : '#fef2f2'}; border: 1px solid ${bookingData.termsAccepted ? '#bbf7d0' : '#fecaca'}; padding: 16px; border-radius: 6px; margin-bottom: 24px;">
              <p style="margin: 0; color: #0f172a; font-size: 15px;">Accepted 50% Deposit Term: <strong style="color: ${bookingData.termsAccepted ? '#16a34a' : '#dc2626'};">${bookingData.termsAccepted ? '✓ Yes' : '❌ No'}</strong></p>
            </div>

            <div style="margin-top: 40px; padding-top: 20px; border-top: 1px solid #e2e8f0; text-align: center; color: #94a3b8; font-size: 13px;">
              <p>This inquiry was generated via the Keel Standard booking portal.</p>
            </div>
          </div>
        </div>
        `;
      }

      // If SMTP credentials are not provided, log the email and return success
      // This allows testing the flow without setting up an email account immediately
      if (!process.env.SMTP_USER || !process.env.SMTP_PASS) {
        console.log("SMTP credentials not configured. Email would have been sent:");
        console.log("To: ace@keelstandard.com");
        console.log("Subject:", subject);
        console.log("Body:", bodyText);
        return res.json({ success: true, message: "Booking saved (email simulated due to missing SMTP config)" });
      }

      // Send the email asynchronously in the background so the frontend doesn't hang
      // waiting for the SMTP server to respond (which can sometimes take minutes)
      transporter.sendMail({
        from: process.env.SMTP_FROM || process.env.SMTP_USER,
        to: "ace@keelstandard.com",
        replyTo: bookingData.clientEmail,
        subject: subject,
        text: bodyText,
        html: htmlBody,
        date: new Date(), // Explicitly set the date header to now
      }).then(info => {
        console.log("Message sent successfully in background: %s", info.messageId);
      }).catch(error => {
        console.error("Error sending booking email in background:", error);
      });

      // Immediately return success to the frontend
      res.json({ success: true, message: "Booking request queued successfully" });
    } catch (error) {
      console.error("Error processing booking request:", error);
      res.status(500).json({ success: false, error: "Failed to process booking request" });
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
