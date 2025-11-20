export enum AttendanceType {
  IN = 'MASUK',
  OUT = 'PULANG',
  LATE = 'TELAT',
  PERMIT = 'IZIN',
  OVERTIME = 'LEMBUR'
}

export interface Employee {
  id: number;
  name: string;
}

export interface AttendanceRecord {
  id: string;
  employeeId: number;
  employeeName: string;
  type: AttendanceType;
  timestamp: number; // Unix timestamp
  photoUrl?: string; // Base64 for late attendance
  note?: string; // For permissions or late reasons
  overtimeHours?: number;
  aiAnalysis?: string; // AI feedback on the late reason
}

export interface DashboardStats {
  totalEmployees: number;
  present: number;
  late: number;
  onLeave: number;
  overtime: number;
}
