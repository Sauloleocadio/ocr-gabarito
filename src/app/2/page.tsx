/* eslint-disable @typescript-eslint/no-unused-vars */
/* eslint-disable @typescript-eslint/no-explicit-any */
/* eslint-disable prefer-const */
/* eslint-disable @typescript-eslint/ban-ts-comment */
"use client";

import { useEffect, useRef, useState } from "react";
declare const cv: any; // <-- aqui
const OPCOES = ["A", "B", "C", "D"]; // Sempre 4 opções por questão

export default function LeitorCanvasDinamico() {
  const [respostas, setRespostas] = useState<Record<number, string>>({});
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const [cvReady, setCvReady] = useState(false);
  useEffect(() => {
    const script = document.createElement("script");
    script.src = "https://docs.opencv.org/4.x/opencv.js";
    script.async = true;
    script.onload = () => {
      // @ts-ignore
      cv["onRuntimeInitialized"] = () => setCvReady(true);
    };
    document.body.appendChild(script);
    return () => {
      document.body.removeChild(script);
    };
  }, []);

  const handleUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !cvReady) return;

    const img = new Image();
    img.onload = () => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      canvas.width = img.width;
      canvas.height = img.height;
      ctx.drawImage(img, 0, 0);

      const src = cv.imread(canvas);
      let gray = new cv.Mat();
      cv.cvtColor(src, gray, cv.COLOR_RGBA2GRAY);

      // Binarizar invertido para bolinhas pretas ficarem brancas
      let thresh = new cv.Mat();
      cv.threshold(gray, thresh, 100, 255, cv.THRESH_BINARY_INV);

      // Encontrar contornos das bolinhas
      let contours = new cv.MatVector();
      let hierarchy = new cv.Mat();
      cv.findContours(
        thresh,
        contours,
        hierarchy,
        cv.RETR_EXTERNAL,
        cv.CHAIN_APPROX_SIMPLE
      );

      type Bolinha = { x: number; y: number; area: number; contour: any };

      let bolinhas: Bolinha[] = [];

      for (let i = 0; i < contours.size(); i++) {
        let cnt = contours.get(i);
        let area = cv.contourArea(cnt);

        // Filtra por área (ajuste dependendo do tamanho das bolinhas)
        if (area > 300 && area < 4000) {
          let moments = cv.moments(cnt);
          let cx = moments.m10 / moments.m00;
          let cy = moments.m01 / moments.m00;
          bolinhas.push({ x: cx, y: cy, area, contour: cnt });
        } else {
          contours.get(i).delete();
        }
      }

      // Agrupar bolinhas por linhas (questões) — agrupamento simples por proximidade Y
      bolinhas.sort((a, b) => a.y - b.y);

      let linhas: Bolinha[][] = [];
      const TOLERANCIA_Y = 30; // pixels de distância vertical para mesma linha

      bolinhas.forEach((b) => {
        let linhaAchada = false;
        for (let linha of linhas) {
          if (Math.abs(linha[0].y - b.y) < TOLERANCIA_Y) {
            linha.push(b);
            linhaAchada = true;
            break;
          }
        }
        if (!linhaAchada) {
          linhas.push([b]);
        }
      });

      // Ordenar bolinhas dentro de cada linha pelo X (esquerda -> direita)
      linhas.forEach((linha) => linha.sort((a, b) => a.x - b.x));

      // Agora para cada linha (questão), verificar qual bolinha está mais preenchida
      // Para isso, vamos extrair a ROI (área) da bolinha no thresh e medir a quantidade de pixels brancos (marcação)
      let respostasDetectadas: Record<number, string> = {};

      linhas.forEach((linha, i) => {
        let melhorIndice = -1;
        let melhorPreenchimento = -1;

        linha.forEach((bolinha, idx) => {
          // Extrair ROI na imagem threshold para medir pixels marcados
          // pegar boundingRect para ROI
          let rect = cv.boundingRect(bolinha.contour);
          let roi = thresh.roi(rect);
          // Contar pixels brancos na ROI (marcados)
          let totalPixels = roi.rows * roi.cols;
          let whitePixels = cv.countNonZero(roi);
          roi.delete();

          if (whitePixels > melhorPreenchimento) {
            melhorPreenchimento = whitePixels;
            melhorIndice = idx;
          }
        });

        // Se melhorPreenchimento passar de um limite mínimo, assume marcado
        const LIMIAR_MARCACAO = 100; // ajustar conforme imagem
        if (melhorPreenchimento > LIMIAR_MARCACAO && melhorIndice !== -1) {
          respostasDetectadas[i + 1] = OPCOES[melhorIndice];
        } else {
          respostasDetectadas[i + 1] = "❌ Não marcada";
        }
      });

      setRespostas(respostasDetectadas);

      // liberar memória
      src.delete();
      gray.delete();
      thresh.delete();
      contours.delete();
      hierarchy.delete();
      bolinhas.forEach((b) => b.contour.delete());
    };

    img.src = URL.createObjectURL(file);
  };

  return (
    <div className="p-6 max-w-md mx-auto">
      <h1 className="text-xl font-bold mb-4">Leitor de Gabarito Dinâmico</h1>
      <input type="file" accept="image/*" onChange={handleUpload} />
      <canvas ref={canvasRef} style={{ display: "none" }} />
      <div className="mt-6">
        <h2 className="text-lg font-semibold">Respostas Detectadas:</h2>
        <ul className="list-disc ml-6 mt-2">
          {Object.entries(respostas).map(([q, r]) => (
            <li key={q}>
              Questão {q}: <strong>{r}</strong>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
