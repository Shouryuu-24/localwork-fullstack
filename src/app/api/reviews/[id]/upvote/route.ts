import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import { checkRateLimit } from "@/lib/security";

export async function POST(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: "Login untuk konfirmasi ulasan." }, { status: 401 });
    }

    const rate = checkRateLimit(`upvote:${user.userId}`, 30, 60_000);
    if (!rate) {
      return NextResponse.json({ error: "Terlalu cepat, tunggu sebentar." }, { status: 429 });
    }

    const { id } = await context.params;
    const review = await prisma.review.findUnique({
      where: { id },
      select: { id: true, upvotedBy: true },
    });

    if (!review) {
      return NextResponse.json({ error: "Ulasan tidak ditemukan." }, { status: 404 });
    }

    const hasUpvoted = review.upvotedBy.includes(user.userId);
    const updatedList = hasUpvoted
      ? review.upvotedBy.filter((uid) => uid !== user.userId)
      : [...review.upvotedBy, user.userId];

    const updated = await prisma.review.update({
      where: { id },
      data: { upvotedBy: updatedList },
      select: { id: true, upvotedBy: true },
    });

    return NextResponse.json({ upvotedBy: updated.upvotedBy });
  } catch {
    return NextResponse.json({ error: "Gagal memperbarui vote." }, { status: 500 });
  }
}