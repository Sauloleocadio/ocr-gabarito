/* eslint-disable @next/next/no-img-element */
"use client";

import React, { useState } from "react";
import Tesseract from "tesseract.js";

export default function Home() {
  const [image, setImage] = useState<string | null>(null);
  const [text, setText] = useState("");
  const [loading, setLoading] = useState(false);

  const handleImageChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async () => {
      const base64 = reader.result as string;
      setImage(base64);
      setLoading(true);

      const { data } = await Tesseract.recognize(base64, "por", {
        logger: (m) => console.log(m),
      });

      setText(data.text);
      setLoading(false);
    };
    reader.readAsDataURL(file);
  };

  return (
    <main className="flex items-center justify-center flex-col h-screen">
      <div className="bg-gray-200 p-2 rounded-2xl">
        <h1 className="flex items-center justify-center">Gabarito OCR</h1>
        <input type="file" accept="image/*" onChange={handleImageChange} />
        {loading && <p>Reconhecendo texto...</p>}
        {image && <img src={image} alt="preview" width={200} />}
        <pre style={{ whiteSpace: "pre-wrap" }}>{text}</pre>
      </div>
    </main>
  );
}
