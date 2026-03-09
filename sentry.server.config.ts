import * as Sentry from "@sentry/nextjs";

Sentry.init({
  dsn: "https://10f30c9e7063f5b6bbdcf429ae944fef@o4511015492911104.ingest.de.sentry.io/4511015516307536",
  integrations: [
    Sentry.consoleLoggingIntegration({ levels: ["log", "warn", "error"] }),
  ],
  tracesSampleRate: 1,
  enableLogs: true,
  debug: false,
});