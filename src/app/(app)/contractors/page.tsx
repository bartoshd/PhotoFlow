import { db } from "@/lib/db";
import { ContractorsDirectory } from "@/components/contractors/contractors-directory";
import type { ContractorItem } from "@/components/contractors/contractor-form-dialog";

export const dynamic = "force-dynamic";

export default async function ContractorsPage() {
  const contractors = await db.contractor.findMany({
    include: {
      _count: { select: { shoots: true } },
    },
    orderBy: { name: "asc" },
  });

  const items: ContractorItem[] = contractors.map((c) => ({
    id: c.id,
    name: c.name,
    role: c.role,
    phone: c.phone,
    telegram: c.telegram,
    instagram: c.instagram,
    facebook: c.facebook,
    avatarUrl: c.avatarUrl,
    notes: c.notes,
    shootsCount: c._count.shoots,
  }));

  return <ContractorsDirectory contractors={items} />;
}
