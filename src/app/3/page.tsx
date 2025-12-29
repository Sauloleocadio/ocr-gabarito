/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useEffect, useRef, useState } from "react";

type PosicaoQuadrado = {
  x: number;
  y: number;
};

type Respostas = Record<number, string>;

const respostasCorretas = {
  1: "A",
  2: "B",
  3: "C",
  5: "C",
  6: "D",
  7: "C",
  8: "D",
  9: "D",
  10: "A",
};

export default function LeitorGabarito() {
  const NUM_QUESTOES = 10;
  const OPCOES = ["A", "B", "C", "D"];

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [respostas, setRespostas] = useState<Respostas>({});
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  const [imgLoaded, setImgLoaded] = useState(false);
  const [resultadoComparacao, setResultadoComparacao] = useState<
    { questao: number; correta: string; marcada: string; acertou: boolean }[]
  >([]);

  const [limiarMarcacao, setLimiarMarcacao] = useState(170);
  const [xInicial, setXInicial] = useState(174);
  const [yInicial, setYInicial] = useState(58);
  const [espacoHorizontal, setEspacoHorizontal] = useState(88);
  const [espacoVertical, setEspacoVertical] = useState(90);
  const [areaLargura, setAreaLargura] = useState(50);
  const [areaAltura, setAreaAltura] = useState(70);

  const [posicoes, setPosicoes] = useState<PosicaoQuadrado[][]>(() => {
    return Array.from({ length: NUM_QUESTOES }, (_, i) =>
      Array.from({ length: OPCOES.length }, (_, j) => ({
        x: xInicial + j * espacoHorizontal,
        y: yInicial + i * espacoVertical,
      }))
    );
  });

  useEffect(() => {
    const novasPosicoes = Array.from({ length: NUM_QUESTOES }, (_, i) =>
      Array.from({ length: OPCOES.length }, (_, j) => ({
        x: xInicial + j * espacoHorizontal,
        y: yInicial + i * espacoVertical,
      }))
    );
    setPosicoes(novasPosicoes);
  }, [xInicial, yInicial, espacoHorizontal, espacoVertical]);

  const handleUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const originalImage = new Image();
    originalImage.onload = () => {
      // Cria canvas temporário para redimensionar
      const tempCanvas = document.createElement("canvas");
      const tempCtx = tempCanvas.getContext("2d");

      const TARGET_WIDTH = 652;
      const TARGET_HEIGHT = 962;

      tempCanvas.width = TARGET_WIDTH;
      tempCanvas.height = TARGET_HEIGHT;

      tempCtx?.drawImage(originalImage, 0, 0, TARGET_WIDTH, TARGET_HEIGHT);

      const resizedImg = new Image();
      resizedImg.onload = () => {
        setImg(resizedImg);
        setImgLoaded(true);
        setRespostas({});
        desenhar(resizedImg, posicoes);
      };
      resizedImg.src = tempCanvas.toDataURL("image/jpeg", 1.0);
    };

    originalImage.src = URL.createObjectURL(file);
  };

  const desenhar = (
    image: HTMLImageElement,
    posicoes: PosicaoQuadrado[][],
    destaques?: { linha: number; coluna: number; cor: string }[]
  ) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    canvas.width = image.width;
    canvas.height = image.height;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(image, 0, 0);

    posicoes.forEach((linha, i) => {
      linha.forEach((pos, j) => {
        const cor =
          destaques?.find((d) => d.linha === i && d.coluna === j)?.cor ??
          "gray";
        ctx.strokeStyle = cor;
        ctx.lineWidth = 2;
        ctx.strokeRect(pos.x, pos.y, areaLargura, areaAltura);
      });
    });
  };

  const processarRespostas = () => {
    const canvas = canvasRef.current;
    if (!canvas || !img) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const novasRespostas: Respostas = {};
    const destaques: { linha: number; coluna: number; cor: string }[] = [];

    posicoes.forEach((linha, i) => {
      let menorLum = 255;
      let marcada = false;
      let letraFinal = "";

      linha.forEach((pos, j) => {
        const imageData = ctx.getImageData(
          pos.x,
          pos.y,
          areaLargura,
          areaAltura
        );
        const data = imageData.data;

        let somaLum = 0;
        for (let k = 0; k < data.length; k += 4) {
          const r = data[k];
          const g = data[k + 1];
          const b = data[k + 2];
          const lum = 0.3 * r + 0.59 * g + 0.11 * b;
          somaLum += lum;
        }

        const mediaLum = somaLum / (data.length / 4);
        if (mediaLum < limiarMarcacao && mediaLum < menorLum) {
          menorLum = mediaLum;
          letraFinal = OPCOES[j];
          marcada = true;
        }
      });

      linha.forEach((_, j) => {
        const cor =
          OPCOES[j] === letraFinal ? "green" : marcada ? "gray" : "red";
        destaques.push({ linha: i, coluna: j, cor });
      });

      novasRespostas[i + 1] = marcada ? letraFinal : "❌ Não marcada";
    });

    setRespostas(novasRespostas);
    desenhar(img, posicoes, destaques);
  };

  const [arrastando, setArrastando] = useState<{
    linha: number;
    coluna: number;
    offsetX: number;
    offsetY: number;
  } | null>(null);

  const getEventPosition = (
    e: React.MouseEvent | React.TouchEvent
  ): { x: number; y: number } => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    const isTouch = "touches" in e;
    const clientX = isTouch ? e.touches[0].clientX : (e as any).clientX;
    const clientY = isTouch ? e.touches[0].clientY : (e as any).clientY;
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    const x = (clientX - rect.left) * scaleX;
    const y = (clientY - rect.top) * scaleY;
    return { x, y };
  };

  const handleDown = (
    e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>
  ) => {
    e.preventDefault();
    const { x, y } = getEventPosition(e);

    for (let i = 0; i < NUM_QUESTOES; i++) {
      for (let j = 0; j < OPCOES.length; j++) {
        const { x: qx, y: qy } = posicoes[i][j];
        if (
          x >= qx &&
          x <= qx + areaLargura &&
          y >= qy &&
          y <= qy + areaAltura
        ) {
          setArrastando({
            linha: i,
            coluna: j,
            offsetX: x - qx,
            offsetY: y - qy,
          });
          return;
        }
      }
    }
  };

  const handleMove = (
    e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>
  ) => {
    if (!arrastando || !img) return;
    e.preventDefault();
    const { x, y } = getEventPosition(e);

    const novas = [...posicoes];
    novas[arrastando.linha][arrastando.coluna] = {
      x: x - arrastando.offsetX,
      y: y - arrastando.offsetY,
    };
    setPosicoes(novas);
    desenhar(img, novas);
  };

  const handleUp = () => setArrastando(null);

  const limparTudo = () => {
    setRespostas({});
    setImg(null);
    setImgLoaded(false);
    setResultadoComparacao([]);
    const canvas = canvasRef.current;
    if (canvas) {
      const ctx = canvas.getContext("2d");
      if (ctx) ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
  };

  const compararRespostas = () => {
    const resultado = Object.entries(respostasCorretas).map(
      ([key, correta]) => {
        const questao = Number(key);
        const marcada = respostas[questao] || "❌ Não marcada";
        const acertou = marcada === correta;
        return { questao, correta, marcada, acertou };
      }
    );

    setResultadoComparacao(resultado);
  };

  return (
    <div className="p-4 max-w-full">
      <h1 className="text-xl font-bold mb-4 text-center">Leitor de Gabarito</h1>

      <input
        type="file"
        accept="image/*"
        // capture="environment"
        onChange={handleUpload}
        className="mb-4 w-full"
      />

      <div className="grid grid-cols-2 gap-2 mb-4 text-sm">
        <label>
          Limiar:
          <Input
            type="number"
            value={limiarMarcacao}
            onChange={(e) => setLimiarMarcacao(Number(e.target.value))}
            className="border p-1 w-full"
          />
        </label>
        <label>
          Posição X Inicial:
          <Input
            type="number"
            value={xInicial}
            onChange={(e) => setXInicial(Number(e.target.value))}
            className="border p-1 w-full"
          />
        </label>
        <label>
          Posição Y Inicial:
          <Input
            type="number"
            value={yInicial}
            onChange={(e) => setYInicial(Number(e.target.value))}
            className="border p-1 w-full"
          />
        </label>
        <label>
          Espaço Horizontal:
          <Input
            type="number"
            value={espacoHorizontal}
            onChange={(e) => setEspacoHorizontal(Number(e.target.value))}
            className="border p-1 w-full"
          />
        </label>
        <label>
          Espaço Vertical:
          <Input
            type="number"
            value={espacoVertical}
            onChange={(e) => setEspacoVertical(Number(e.target.value))}
            className="border p-1 w-full"
          />
        </label>
        <label>
          Largura Área:
          <Input
            type="number"
            value={areaLargura}
            onChange={(e) => setAreaLargura(Number(e.target.value))}
            className="border p-1 w-full"
          />
        </label>
        <label>
          Altura Área:
          <Input
            type="number"
            value={areaAltura}
            onChange={(e) => setAreaAltura(Number(e.target.value))}
            className="border p-1 w-full"
          />
        </label>
      </div>

      <div className="flex gap-2 mb-2 w-full">
        <Button
          className="w-1/3"
          onClick={processarRespostas}
          disabled={!imgLoaded}
        >
          Processar
        </Button>
        {imgLoaded && (
          <Button
            className="w-1/3"
            onClick={compararRespostas}
            variant="outline"
          >
            Comparar respostas
          </Button>
        )}

        <Button className="w-1/3" onClick={limparTudo} variant="destructive">
          Limpar
        </Button>
      </div>

      <canvas
        ref={canvasRef}
        onMouseDown={handleDown}
        onMouseMove={handleMove}
        onMouseUp={handleUp}
        onTouchStart={handleDown}
        onTouchMove={handleMove}
        onTouchEnd={handleUp}
        className="border w-full max-h-[80vh] object-contain"
      />

      <div className="mt-6">
        <h2 className="font-semibold">Respostas Detectadas:</h2>
        {Object.keys(respostas).length === 0 ? (
          <p className="text-gray-500 mt-2">Nenhuma resposta detectada.</p>
        ) : (
          <ul className="list-disc ml-5 mt-2">
            {Object.entries(respostas).map(([q, r]) => (
              <li key={q}>
                Questão {q}: <strong>{r}</strong>
              </li>
            ))}
          </ul>
        )}
      </div>
      <div className="mt-6">
        {resultadoComparacao.length > 0 && (
          <div className="mt-6">
            <h2 className="font-semibold">Resultado da Comparação:</h2>
            <ul className="list-disc ml-5 mt-2">
              {resultadoComparacao.map(
                ({ questao, correta, marcada, acertou }) => (
                  <li
                    key={questao}
                    className={acertou ? "text-green-600" : "text-red-600"}
                  >
                    Questão {questao}: {acertou ? "✅" : "❌"} Sua resposta:{" "}
                    <strong>{marcada}</strong> — Correta:{" "}
                    <strong>{correta}</strong>
                  </li>
                )
              )}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
}
