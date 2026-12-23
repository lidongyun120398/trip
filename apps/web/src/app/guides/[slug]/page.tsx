import { City } from '../../../components/city';

export default async function GuidePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return <City key={slug} slug={slug} />;
}
