// Lazy ECharts wrapper (SPEC 13: ECharts is lazy-loaded). Only the treemap and charts use it.
import { forwardRef, lazy, Suspense, useImperativeHandle, useRef } from "react";
import type { EChartsOption } from "echarts";

const ReactECharts = lazy(async () => {
  const [{ default: Comp }, echarts] = await Promise.all([import("echarts-for-react/lib/core"), import("./echarts-setup")]);
  type Props = React.ComponentProps<typeof Comp>;
  const Wrapped = forwardRef<unknown, Omit<Props, "echarts">>((props, ref) => <Comp ref={ref as never} echarts={echarts.default} {...(props as Props)} />);
  return { default: Wrapped };
});

export interface EChartHandle {
  getDataURL: () => string | null;
}

export const EChart = forwardRef<EChartHandle, { option: EChartsOption; height: number; label: string; onClick?: (p: { data?: unknown; name?: string }) => void }>(
  function EChart({ option, height, label, onClick }, ref) {
    const inner = useRef<{ getEchartsInstance: () => { getDataURL: (o: object) => string } } | null>(null);
    useImperativeHandle(ref, () => ({
      getDataURL: () => inner.current?.getEchartsInstance().getDataURL({ pixelRatio: 2, backgroundColor: "#fff", type: "png" }) ?? null,
    }));
    return (
      <div role="img" aria-label={label} style={{ height }}>
        <Suspense fallback={<div className="h-full w-full bg-surface animate-pulse" />}>
          <ReactECharts
            ref={inner as never}
            option={option}
            style={{ height, width: "100%" }}
            notMerge
            opts={{ renderer: "canvas" }}
            onEvents={onClick ? { click: onClick } : undefined}
          />
        </Suspense>
      </div>
    );
  },
);
