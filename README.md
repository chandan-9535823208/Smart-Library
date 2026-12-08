# SeatScout

SeatScout is a campus library seat-finder prototype. Students can browse sample seats by floor and zone, check recent availability, and report a seat as free or in use. Reports older than 15 minutes are shown as needing a fresh check.

## Run locally

```powershell
npm install
npm run dev
```

The demo data is stored in this browser only. Use **Reset demo** to restore the sample layout.

## Current scope

- Interactive floor and study-zone filters
- Seat status reports with a 15-minute freshness window
- Local browser persistence for demonstration
- Responsive layout for desktop and mobile

This is currently a frontend demo, not an AWS-connected application. No AWS resources have been created. A DynamoDB-backed API and deployment are still needed before treating this as a cloud-hosted challenge submission. The challenge deadline in the supplied brief was 27 November 2026, so confirm with Techfest whether late submissions are accepted.
