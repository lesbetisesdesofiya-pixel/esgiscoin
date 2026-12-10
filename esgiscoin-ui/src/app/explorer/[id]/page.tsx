import BlockDetailClient from "./BlockDetailClient";

export const instant = false;

export default async function BlockDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <BlockDetailClient id={decodeURIComponent(id)} />;
}