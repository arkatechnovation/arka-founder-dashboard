import { Badge } from '@/components/ui';

export function EnquiryServices({ services }) {
  if (!Array.isArray(services) || !services.length) return null;
  return <div className="flex flex-wrap gap-1">{services.map((service) =>
    <Badge key={service}>{service}</Badge>,
  )}</div>;
}
