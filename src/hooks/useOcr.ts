export async function useOcr(imageBase64: string) {
  const res = await fetch("/api/ocr", {
    method: "POST",
    body: JSON.stringify({ imageBase64 }),
    headers: { "Content-Type": "application/json" },
  });

  const { text } = await res.json();

  return text;
}
