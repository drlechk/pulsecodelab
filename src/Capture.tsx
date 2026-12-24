import { useState } from "react";
import { Camera, Check, LoaderCircle, TriangleAlert } from "lucide-react";
import { toBlob } from "html-to-image";

export function Capture({ title, de }: { title: string; de: boolean }) {
  const [state, set] = useState<"idle" | "wait" | "done" | "error">("idle");
  const label = (de ? "PNG speichern · " : "Save PNG · ") + title;
  const Icon = {
    idle: Camera,
    wait: LoaderCircle,
    done: Check,
    error: TriangleAlert,
  }[state];
  async function capture(button: HTMLButtonElement) {
    const target = button.closest<HTMLElement>(
      ".panel,.metrics,aside,.instrument,.chapter,.quickCard,.experiment,.offline,.status",
    );
    if (!target || state === "wait") return;
    set("wait");
    // Typeset exported articles at a fixed width even on a narrow phone.
    const print = target.matches("article")
      ? document.createElement("div")
      : null;
    try {
      if (print) {
        print.className = "handbook";
        print.setAttribute("aria-hidden", "true");
        print.style.cssText =
          "position:fixed;left:-2000px;top:0;width:840px;pointer-events:none";
        const copy = target.cloneNode(true) as HTMLElement;
        copy.style.cssText = "padding:30px;border:0;margin:0";
        print.append(copy);
        document.body.append(print);
      }
      await document.fonts.ready;
      const blob = await toBlob(
        (print?.firstElementChild as HTMLElement | null) ?? target,
        {
          cloneTimeSliceMs: 0,
          backgroundColor: getComputedStyle(document.documentElement)
            .getPropertyValue("--panel")
            .trim(),
          preferredFontFormat: "woff2",
          pixelRatio: 2,
          filter: (node) =>
            !node.matches?.(
              ".capture,.readout,dialog,.panelhead .icon,.panelhead .zoom,.sidehead .icon,.noiseRefresh,.instrumentTitle a,.adjust button",
            ),
          ...(target.matches("aside")
            ? { height: target.scrollHeight + 2 }
            : {}),
          style: {
            margin: "0",
            position: "relative",
            inset: "auto",
            transform: "none",
            boxShadow: "none",
          },
        },
      );
      if (!blob) throw Error("No PNG output");
      const a = document.createElement("a");
      a.download =
        "PulseCodeLab-" + title.replace(/[^\p{L}\p{N}]+/gu, "-") + ".png";
      a.href = URL.createObjectURL(blob);
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 30000);
      set("done");
    } catch (error) {
      console.error(error);
      set("error");
    } finally {
      print?.remove();
    }
    setTimeout(() => set("idle"), 2500);
  }
  return (
    <button
      type="button"
      className={"capture " + state}
      aria-label={label}
      title={
        state === "error"
          ? de
            ? "Export fehlgeschlagen"
            : "Export failed"
          : label
      }
      onClick={(e) => capture(e.currentTarget)}
    >
      <Icon size={16} />
    </button>
  );
}
