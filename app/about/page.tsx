import prisma from "@/lib/prisma";
import type { GalleryItem } from "@/lib/admin-data";
import AboutClient from "./AboutClient";

export const dynamic = "force-dynamic";

export default async function AboutPage() {
  const galleryItems = await prisma.galleryItem.findMany({
    where: { status: "Active" },
    orderBy: { createdAt: "desc" },
  });

  return <AboutClient galleryItems={galleryItems as GalleryItem[]} />;
}
