import type { NextApiRequest, NextApiResponse } from 'next';
export default function handler(req: NextApiRequest, res: NextApiResponse) {
  res.setHeader('Cache-Control', 'no-store, max-age=0');
  if (req.method !== 'GET') { res.setHeader('Allow', 'GET'); return res.status(405).end(); }
  const environment = process.env.DEPLOYMENT_ENV === 'production' ? 'production' : 'staging';
  return res.status(200).json({ environment, analyticsEnabled: environment === 'production' && process.env.ANALYTICS_ENABLED === 'true' });
}
