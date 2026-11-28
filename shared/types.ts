export type Component = 'blade' | 'tower' | 'nacelle';
export type DefectStatus = 'pending' | 'confirmed' | 'recheck' | 'closed' | 'dismissed';
export type TaskStatus = 'planned' | 'collecting' | 'review' | 'completed' | 'cancelled';
export type Severity = 'high' | 'medium' | 'low';
export interface Turbine {
  id: string; name: string; latitude: number | null; longitude: number | null;
  model: string | null; hub_height: number | null; source: string;
}
export interface Task {
  id: string; name: string; turbine_ids: string[]; components: Component[];
  status: TaskStatus; scheduled_at: string; operator: string; notes: string;
  source: string; created_at: string; updated_at: string; uninspected_reason: string;
  coverage: number; missing: { turbine_id: string; component: Component }[]; evidence_count: number;
}
export interface Evidence {
  id: string; task_id: string; turbine_id: string; component: Component;
  filename: string; url: string; width: number; height: number; size: number;
  created_at: string; source: string;
}
export interface Defect {
  id: string; turbine_id: string; component: Component; title: string;
  location: string; severity: Severity; status: DefectStatus; description: string;
  evidence_id: string | null; source: string; created_at: string; updated_at: string;
  history: { status: DefectStatus; note: string; at: string; evidence_id?: string | null }[];
}
export interface Data {
  turbines: Turbine[]; tasks: Task[]; defects: Defect[]; evidence: Evidence[];
  integrations: { drone: boolean; ai: boolean; coordinates: boolean };
  site: { name: string; count: number; terrain: string; notice: string };
}
export const componentNames: Record<Component, string> = { blade: '叶片', tower: '塔筒', nacelle: '机舱外围' };
export const taskNames: Record<TaskStatus, string> = { planned: '待开展', collecting: '资料采集中', review: '待检查归档', completed: '已归档', cancelled: '已取消' };
export const defectNames: Record<DefectStatus, string> = { pending: '待复核', confirmed: '已确认', recheck: '待复检', closed: '已关闭', dismissed: '已驳回' };
export const severityNames: Record<Severity, string> = { high: '高优先级', medium: '中优先级', low: '低优先级' };
export const activeDefect = (d: Defect) => !['closed', 'dismissed'].includes(d.status);
