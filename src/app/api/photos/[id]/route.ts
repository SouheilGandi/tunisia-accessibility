import { db } from "@/server/db/client";
import { getPhoto } from "@/server/photos";

const isUuid = (value: string) =>
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);

/** Serves an observation photo. Photos never change, so cache them forever. */
export async function GET(_request: Request, { params }: RouteContext<"/api/photos/[id]">) {
  const { id } = await params;
  const photo = isUuid(id) ? await getPhoto(db(), id) : null;
  if (!photo) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(photo.data), {
    headers: {
      "Content-Type": photo.contentType,
      "Content-Length": String(photo.data.byteLength),
      "Cache-Control": "public, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
