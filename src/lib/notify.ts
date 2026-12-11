import { sosMessage } from './sosMessage';

export type DispatchTarget = { contactName: string; channel: 'SMS' | 'EMAIL'; target: string };

/**
 * Hands an SOS alert to the delivery gateway configured in SOS_WEBHOOK_URL (JSON POST per message).
 * Every dispatch is also written to the server log. With no gateway configured the dispatch stays
 * QUEUED, so nothing is reported as delivered that was not; the SOS screen offers one-tap
 * WhatsApp/SMS buttons so the user can send the alert themselves immediately.
 */
export async function deliver(
  t: DispatchTarget,
  info: { userName: string; lat: number; lng: number; incidentId: string },
): Promise<'SENT' | 'FAILED' | 'QUEUED'> {
  const message = sosMessage(info.userName, info.lat, info.lng);
  const url = process.env.SOS_WEBHOOK_URL;

  if (!url) {
    console.info(`[SOS ${info.incidentId}] queued ${t.channel} to ${t.contactName} <${t.target}>: ${message.replace(/\n/g, ' | ')}`);
    return 'QUEUED';
  }
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        type: 'SOS_ALERT',
        channel: t.channel,
        to: t.target,
        contactName: t.contactName,
        message,
        incidentId: info.incidentId,
        lat: info.lat,
        lng: info.lng,
      }),
      signal: AbortSignal.timeout(6000),
    });
    const status = res.ok ? 'SENT' : 'FAILED';
    console.info(`[SOS ${info.incidentId}] ${status} ${t.channel} to ${t.contactName}`);
    return status;
  } catch {
    console.error(`[SOS ${info.incidentId}] FAILED ${t.channel} to ${t.contactName}`);
    return 'FAILED';
  }
}
