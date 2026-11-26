// Tree-shaken ECharts: only the chart types this page uses.
import * as echarts from "echarts/core";
import { BarChart, LineChart, ScatterChart, TreemapChart } from "echarts/charts";
import { GridComponent, TooltipComponent, MarkLineComponent } from "echarts/components";
import { CanvasRenderer } from "echarts/renderers";

echarts.use([BarChart, LineChart, ScatterChart, TreemapChart, GridComponent, TooltipComponent, MarkLineComponent, CanvasRenderer]);

export default echarts;
