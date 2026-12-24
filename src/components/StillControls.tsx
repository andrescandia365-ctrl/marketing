// What "Imagen fija" and Publicidad's "Estáticos" share: the brand's fonts, where the words go, how the picture fits,
// the tool's watermark, and the strip of variants.
import { useEffect, useState, type RefObject } from "react";
import type { Brand } from "../../shared/series.ts";
import { ALIGNS, ALIGN_LABEL, CORNERS, CORNER_LABEL, PLACEMENTS, PLACEMENT_LABEL, type Align, type Corner, type KeepOut, type Placement, type StillFit, type StillVariant } from "../../shared/stillLayout.ts";
import { brandFontsKey, ensureBrandFonts } from "../lib/fonts.ts";
import { Field, Segmented, inputClass } from "./ui.tsx";

// True once the brand's fonts loaded: an export waits for them, and is blocked if one did not load.
export function useBrandFontsReady(series: { id: string; brand: Brand }): boolean {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let alive = true;
    ensureBrandFonts(series.id, series.brand).then((missing) => {
      if (alive) setReady(!missing.length);
    });
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [series.id, brandFontsKey(series.brand)]);
  return ready;
}

export function PlacementField({ value, onChange }: { value: Placement[]; onChange: (value: Placement[]) => void }) {
  return (
    <Field label="Lugar del texto" group>
      <div className="flex flex-wrap gap-3">
        {PLACEMENTS.map((p) => (
          <label key={p} className="flex items-center gap-1">
            <input type="checkbox" checked={value.includes(p)} onChange={(e) => onChange(e.target.checked ? [...value, p] : value.filter((x) => x !== p))} />
            {PLACEMENT_LABEL[p]}
          </label>
        ))}
      </div>
    </Field>
  );
}

export function AlignField({ value, onChange }: { value: Align; onChange: (value: Align) => void }) {
  return (
    <Field label="Alineación" group>
      <Segmented value={value} onChange={onChange} options={ALIGNS.map((a) => ({ value: a, label: ALIGN_LABEL[a] }))} />
    </Field>
  );
}

export function FitField({ value, onChange }: { value: StillFit; onChange: (value: StillFit) => void }) {
  return (
    <Field label="En 4:5 y 1:1" group>
      <Segmented
        value={value}
        onChange={onChange}
        options={[
          { value: "full", label: "Cuadro completo" },
          { value: "crop", label: "Recortar (sin cortar la marca de agua)" },
        ]}
      />
    </Field>
  );
}

// Where the image tool leaves its watermark, as a share of the picture: words never go there and a crop never cuts it.
export function KeepOutField({ label, hint, value, onChange }: { label: string; hint: string; value: KeepOut; onChange: (value: KeepOut) => void }) {
  const side = (name: string, key: "w" | "h", min: number) => (
    <label className="flex items-center gap-1">
      {name}
      <input
        type="number"
        min={min}
        max={60}
        className={`${inputClass} w-16 py-1 text-xs`}
        value={Math.round(value[key] * 100)}
        onChange={(e) => onChange({ ...value, [key]: Math.min(60, Math.max(min, Number(e.target.value) || min)) / 100 })}
      />
      %
    </label>
  );
  return (
    <Field label={label} group hint={hint}>
      <div className="flex flex-wrap items-center gap-2">
        <select
          className={`${inputClass} w-auto py-1 text-xs`}
          value={value.corner}
          aria-label="Esquina de la marca de agua"
          onChange={(e) => onChange({ corner: e.target.value as Corner | "none", w: value.w || 0.22, h: value.h || 0.07 })}
        >
          {CORNERS.map((c) => (
            <option key={c} value={c}>
              {CORNER_LABEL[c]}
            </option>
          ))}
          <option value="none">no tiene</option>
        </select>
        {value.corner !== "none" && (
          <>
            {side("ancho", "w", 5)}
            {side("alto", "h", 3)}
          </>
        )}
      </div>
    </Field>
  );
}

// One small canvas per variant (`canvases`, painted by the caller); touching one selects it.
export function VariantStrip({
  variants,
  selected,
  onSelect,
  canvases,
  width,
  className = "",
}: {
  variants: StillVariant[];
  selected: number;
  onSelect: (index: number) => void;
  canvases: RefObject<(HTMLCanvasElement | null)[]>;
  width: number;
  className?: string;
}) {
  return (
    <ul className={`flex flex-wrap gap-2 ${className}`}>
      {variants.map((v, i) => (
        <li key={`${v.n}-${v.headline}-${v.cta}-${v.placement}`}>
          <button type="button" className={`rounded border p-0.5 ${i === selected ? "border-ink" : "border-line"}`} onClick={() => onSelect(i)} title={`${v.headline} · ${v.cta}`}>
            <canvas
              ref={(el) => {
                canvases.current[i] = el;
              }}
              style={{ width }}
            />
            <span className="block text-[10px] text-muted">{v.n}</span>
          </button>
        </li>
      ))}
    </ul>
  );
}
