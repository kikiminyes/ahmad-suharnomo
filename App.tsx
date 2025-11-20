import React, { useState, useEffect, useMemo } from 'react';
import { 
  Users, 
  Clock, 
  LogOut, 
  Calendar, 
  AlertCircle, 
  CheckCircle2, 
  Camera, 
  History,
  Briefcase,
  Moon,
  ChevronRight,
  X
} from 'lucide-react';
import { EMPLOYEES, WORKING_HOURS } from './constants';
import { Employee, AttendanceRecord, AttendanceType, DashboardStats } from './types';
import WebcamCapture from './components/WebcamCapture';
import { analyzeLateReason } from './services/geminiService';

// --- Main Component ---

const App: React.FC = () => {
  // --- State ---
  const [currentView, setCurrentView] = useState<'dashboard' | 'attendance' | 'history'>('dashboard');
  const [selectedEmployee, setSelectedEmployee] = useState<Employee | null>(null);
  const [records, setRecords] = useState<AttendanceRecord[]>([]);
  
  // Form States
  const [attendanceStep, setAttendanceStep] = useState<number>(1); // 1: Select Emp, 2: Action, 3: Details
  const [attendanceType, setAttendanceType] = useState<AttendanceType | null>(null);
  const [note, setNote] = useState('');
  const [capturedImage, setCapturedImage] = useState<string | null>(null);
  const [overtimeHours, setOvertimeHours] = useState<number>(1);
  const [isProcessing, setIsProcessing] = useState(false);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // --- Effects ---
  useEffect(() => {
    // Load records from local storage on mount
    const stored = localStorage.getItem('attendance_records');
    if (stored) {
      try {
        setRecords(JSON.parse(stored));
      } catch (e) {
        console.error("Failed to parse records", e);
      }
    }
  }, []);

  useEffect(() => {
    if (records.length > 0) {
      localStorage.setItem('attendance_records', JSON.stringify(records));
    }
  }, [records]);

  // --- Helpers ---

  const getStats = useMemo((): DashboardStats => {
    const today = new Date().setHours(0,0,0,0);
    const todayRecords = records.filter(r => new Date(r.timestamp).setHours(0,0,0,0) === today);
    
    const present = new Set(todayRecords.filter(r => r.type === AttendanceType.IN || r.type === AttendanceType.LATE).map(r => r.employeeId)).size;
    const late = new Set(todayRecords.filter(r => r.type === AttendanceType.LATE).map(r => r.employeeId)).size;
    const onLeave = new Set(todayRecords.filter(r => r.type === AttendanceType.PERMIT).map(r => r.employeeId)).size;
    const overtime = todayRecords.filter(r => r.type === AttendanceType.OVERTIME).length; // Count sessions

    return {
      totalEmployees: EMPLOYEES.length,
      present,
      late,
      onLeave,
      overtime
    };
  }, [records]);

  const resetForm = () => {
    setSelectedEmployee(null);
    setAttendanceStep(1);
    setAttendanceType(null);
    setNote('');
    setCapturedImage(null);
    setOvertimeHours(1);
    setSuccessMsg(null);
  };

  const handleSubmit = async () => {
    if (!selectedEmployee || !attendanceType) return;

    setIsProcessing(true);

    let finalType = attendanceType;
    let aiFeedback = '';

    // Logic checks
    const now = new Date();
    const currentHour = now.getHours();

    // Check for Late Logic if user selected IN
    if (attendanceType === AttendanceType.IN) {
      if (currentHour >= WORKING_HOURS.START_HOUR) {
        // It is technically late (>= 8:00 AM). 
        // Note: strict inequality > 8 might be better depending on policy, but usually 08:01 is late.
        // For this demo, let's say if it's 8:01 or later.
        const isLate = currentHour > WORKING_HOURS.START_HOUR || (currentHour === WORKING_HOURS.START_HOUR && now.getMinutes() > 0);
        
        if (isLate) {
            finalType = AttendanceType.LATE;
            
            // If AI is enabled (API Key exists), analyze the reason
            if (process.env.API_KEY && (note || capturedImage)) {
               aiFeedback = await analyzeLateReason(selectedEmployee.name, note || "Datang terlambat", capturedImage || undefined);
            }
        }
      }
    }

    const newRecord: AttendanceRecord = {
      id: Date.now().toString(),
      employeeId: selectedEmployee.id,
      employeeName: selectedEmployee.name,
      type: finalType,
      timestamp: Date.now(),
      note: note,
      photoUrl: capturedImage || undefined,
      overtimeHours: attendanceType === AttendanceType.OVERTIME ? overtimeHours : undefined,
      aiAnalysis: aiFeedback
    };

    setRecords(prev => [newRecord, ...prev]);
    
    setIsProcessing(false);
    setSuccessMsg(aiFeedback ? `Absen Berhasil: ${aiFeedback}` : "Data absensi berhasil disimpan.");
    
    setTimeout(() => {
        resetForm();
        setCurrentView('dashboard');
    }, 3000);
  };

  // --- Render Helpers ---

  const formatTime = (ts: number) => {
    return new Date(ts).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
  };

  const formatDate = (ts: number) => {
    return new Date(ts).toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long' });
  };

  // --- Views ---

  const renderDashboard = () => (
    <div className="space-y-6 animate-in fade-in duration-500">
      <header className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">Halo, Admin</h1>
          <p className="text-slate-500">{new Date().toLocaleDateString('id-ID', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}</p>
        </div>
        <button 
          onClick={() => setCurrentView('attendance')}
          className="bg-blue-600 hover:bg-blue-700 text-white px-6 py-3 rounded-xl shadow-lg shadow-blue-600/20 font-semibold transition-all flex items-center gap-2"
        >
          <CheckCircle2 className="w-5 h-5" />
          Catat Absen
        </button>
      </header>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-white p-4 rounded-2xl shadow-sm border border-slate-100">
          <div className="flex items-center gap-3 mb-2">
            <div className="p-2 bg-green-100 rounded-lg text-green-600"><Users className="w-5 h-5" /></div>
            <span className="text-sm text-slate-500 font-medium">Hadir</span>
          </div>
          <p className="text-3xl font-bold text-slate-800">{getStats.present} <span className="text-xs text-slate-400 font-normal">/ {getStats.totalEmployees}</span></p>
        </div>
        <div className="bg-white p-4 rounded-2xl shadow-sm border border-slate-100">
          <div className="flex items-center gap-3 mb-2">
            <div className="p-2 bg-red-100 rounded-lg text-red-600"><AlertCircle className="w-5 h-5" /></div>
            <span className="text-sm text-slate-500 font-medium">Telat</span>
          </div>
          <p className="text-3xl font-bold text-slate-800">{getStats.late}</p>
        </div>
        <div className="bg-white p-4 rounded-2xl shadow-sm border border-slate-100">
          <div className="flex items-center gap-3 mb-2">
            <div className="p-2 bg-yellow-100 rounded-lg text-yellow-600"><Briefcase className="w-5 h-5" /></div>
            <span className="text-sm text-slate-500 font-medium">Izin</span>
          </div>
          <p className="text-3xl font-bold text-slate-800">{getStats.onLeave}</p>
        </div>
        <div className="bg-white p-4 rounded-2xl shadow-sm border border-slate-100">
          <div className="flex items-center gap-3 mb-2">
            <div className="p-2 bg-purple-100 rounded-lg text-purple-600"><Moon className="w-5 h-5" /></div>
            <span className="text-sm text-slate-500 font-medium">Lembur</span>
          </div>
          <p className="text-3xl font-bold text-slate-800">{getStats.overtime}</p>
        </div>
      </div>

      <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
        <div className="p-4 border-b border-slate-100 flex justify-between items-center">
          <h2 className="font-semibold text-slate-800 flex items-center gap-2">
            <History className="w-5 h-5 text-slate-400" />
            Aktivitas Terbaru
          </h2>
          <button onClick={() => setCurrentView('history')} className="text-sm text-blue-600 hover:underline">Lihat Semua</button>
        </div>
        <div className="divide-y divide-slate-50">
            {records.slice(0, 5).map((record) => (
              <div key={record.id} className="p-4 flex items-center justify-between hover:bg-slate-50 transition-colors">
                <div className="flex items-center gap-3">
                  <div className={`w-10 h-10 rounded-full flex items-center justify-center text-white font-bold text-sm
                    ${record.type === AttendanceType.IN ? 'bg-green-500' : 
                      record.type === AttendanceType.OUT ? 'bg-slate-500' :
                      record.type === AttendanceType.LATE ? 'bg-red-500' :
                      record.type === AttendanceType.OVERTIME ? 'bg-purple-500' : 'bg-yellow-500'
                    }`}>
                    {record.employeeName.substring(0,2).toUpperCase()}
                  </div>
                  <div>
                    <p className="font-medium text-slate-800">{record.employeeName}</p>
                    <p className="text-xs text-slate-500 flex items-center gap-1">
                      {record.type === AttendanceType.IN && "Masuk Kerja"}
                      {record.type === AttendanceType.OUT && "Pulang Kerja"}
                      {record.type === AttendanceType.LATE && "Terlambat"}
                      {record.type === AttendanceType.PERMIT && "Izin Tidak Masuk"}
                      {record.type === AttendanceType.OVERTIME && `Lembur (${record.overtimeHours} jam)`}
                      {record.aiAnalysis && <span className="text-blue-500">• AI Verified</span>}
                    </p>
                  </div>
                </div>
                <div className="text-right">
                  <p className="font-semibold text-slate-700">{formatTime(record.timestamp)}</p>
                  <p className="text-xs text-slate-400">{formatDate(record.timestamp)}</p>
                </div>
              </div>
            ))}
            {records.length === 0 && (
              <div className="p-8 text-center text-slate-400">Belum ada data absensi hari ini.</div>
            )}
        </div>
      </div>
    </div>
  );

  const renderAttendanceForm = () => {
    if (successMsg) {
      return (
        <div className="flex flex-col items-center justify-center h-[60vh] text-center p-6 animate-in zoom-in duration-300">
          <div className="w-20 h-20 bg-green-100 text-green-600 rounded-full flex items-center justify-center mb-6">
            <CheckCircle2 className="w-10 h-10" />
          </div>
          <h2 className="text-2xl font-bold text-slate-800 mb-2">Berhasil!</h2>
          <p className="text-slate-600 max-w-md">{successMsg}</p>
        </div>
      );
    }

    return (
      <div className="max-w-2xl mx-auto animate-in slide-in-from-bottom-4 duration-500">
        <button 
          onClick={() => {
            if(attendanceStep > 1) setAttendanceStep(s => s-1);
            else {
                resetForm();
                setCurrentView('dashboard');
            }
          }}
          className="mb-4 text-slate-500 hover:text-slate-800 flex items-center gap-1 text-sm font-medium"
        >
          <ChevronRight className="w-4 h-4 rotate-180" /> Kembali
        </button>
        
        <div className="bg-white rounded-2xl shadow-lg border border-slate-100 overflow-hidden">
          <div className="p-6 bg-slate-50 border-b border-slate-100">
             <h2 className="text-xl font-bold text-slate-800">
               {attendanceStep === 1 && "Pilih Nama Karyawan"}
               {attendanceStep === 2 && `Halo, ${selectedEmployee?.name}`}
               {attendanceStep === 3 && "Konfirmasi Absensi"}
             </h2>
             <div className="flex gap-2 mt-4">
               <div className={`h-1 flex-1 rounded-full ${attendanceStep >= 1 ? 'bg-blue-600' : 'bg-slate-200'}`} />
               <div className={`h-1 flex-1 rounded-full ${attendanceStep >= 2 ? 'bg-blue-600' : 'bg-slate-200'}`} />
               <div className={`h-1 flex-1 rounded-full ${attendanceStep >= 3 ? 'bg-blue-600' : 'bg-slate-200'}`} />
             </div>
          </div>

          <div className="p-6">
            {attendanceStep === 1 && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 max-h-[60vh] overflow-y-auto no-scrollbar">
                {EMPLOYEES.map(emp => (
                  <button
                    key={emp.id}
                    onClick={() => { setSelectedEmployee(emp); setAttendanceStep(2); }}
                    className="text-left p-4 rounded-xl border border-slate-200 hover:border-blue-500 hover:bg-blue-50 transition-all group"
                  >
                    <span className="font-semibold text-slate-700 group-hover:text-blue-700">{emp.name}</span>
                  </button>
                ))}
              </div>
            )}

            {attendanceStep === 2 && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <button 
                  onClick={() => { setAttendanceType(AttendanceType.IN); setAttendanceStep(3); }}
                  className="p-6 rounded-xl border-2 border-slate-100 hover:border-green-500 hover:bg-green-50 transition-all flex flex-col items-center gap-3 text-center group"
                >
                  <div className="w-12 h-12 bg-green-100 text-green-600 rounded-full flex items-center justify-center group-hover:scale-110 transition-transform"><Calendar className="w-6 h-6" /></div>
                  <span className="font-bold text-slate-700">Absen Masuk</span>
                  <span className="text-xs text-slate-500">Mulai jam kerja (08:00)</span>
                </button>

                <button 
                  onClick={() => { setAttendanceType(AttendanceType.OUT); setAttendanceStep(3); }}
                  className="p-6 rounded-xl border-2 border-slate-100 hover:border-blue-500 hover:bg-blue-50 transition-all flex flex-col items-center gap-3 text-center group"
                >
                  <div className="w-12 h-12 bg-blue-100 text-blue-600 rounded-full flex items-center justify-center group-hover:scale-110 transition-transform"><LogOut className="w-6 h-6" /></div>
                  <span className="font-bold text-slate-700">Absen Pulang</span>
                  <span className="text-xs text-slate-500">Selesai jam kerja</span>
                </button>

                <button 
                   onClick={() => { setAttendanceType(AttendanceType.PERMIT); setAttendanceStep(3); }}
                  className="p-6 rounded-xl border-2 border-slate-100 hover:border-yellow-500 hover:bg-yellow-50 transition-all flex flex-col items-center gap-3 text-center group"
                >
                  <div className="w-12 h-12 bg-yellow-100 text-yellow-600 rounded-full flex items-center justify-center group-hover:scale-110 transition-transform"><Briefcase className="w-6 h-6" /></div>
                  <span className="font-bold text-slate-700">Izin / Cuti</span>
                  <span className="text-xs text-slate-500">Sakit atau keperluan lain</span>
                </button>

                <button 
                   onClick={() => { setAttendanceType(AttendanceType.OVERTIME); setAttendanceStep(3); }}
                  className="p-6 rounded-xl border-2 border-slate-100 hover:border-purple-500 hover:bg-purple-50 transition-all flex flex-col items-center gap-3 text-center group"
                >
                  <div className="w-12 h-12 bg-purple-100 text-purple-600 rounded-full flex items-center justify-center group-hover:scale-110 transition-transform"><Clock className="w-6 h-6" /></div>
                  <span className="font-bold text-slate-700">Lembur</span>
                  <span className="text-xs text-slate-500">Catat jam tambahan</span>
                </button>
              </div>
            )}

            {attendanceStep === 3 && (
              <div className="space-y-6">
                
                {/* Late Detection Logic UI */}
                {attendanceType === AttendanceType.IN && new Date().getHours() >= WORKING_HOURS.START_HOUR && (
                  <div className="bg-red-50 border border-red-200 rounded-lg p-4 flex items-start gap-3">
                     <AlertCircle className="w-5 h-5 text-red-600 mt-0.5" />
                     <div>
                        <h3 className="font-semibold text-red-800">Anda Terlambat</h3>
                        <p className="text-sm text-red-600 mb-3">Jam masuk seharusnya pukul 08:00. Harap lampirkan foto bukti/selfie dan alasan keterlambatan.</p>
                        <WebcamCapture onCapture={setCapturedImage} />
                        {capturedImage && (
                          <p className="text-xs text-green-600 mt-2 font-medium text-center">Foto berhasil diambil!</p>
                        )}
                     </div>
                  </div>
                )}

                {attendanceType === AttendanceType.OVERTIME && (
                    <div>
                        <label className="block text-sm font-medium text-slate-700 mb-2">Durasi Lembur (Jam)</label>
                        <input 
                            type="number" 
                            min="1" 
                            max="12"
                            value={overtimeHours}
                            onChange={(e) => setOvertimeHours(parseInt(e.target.value) || 0)}
                            className="w-full border-slate-300 rounded-lg focus:ring-blue-500 focus:border-blue-500" 
                        />
                    </div>
                )}

                {(attendanceType === AttendanceType.PERMIT || (attendanceType === AttendanceType.IN && new Date().getHours() >= WORKING_HOURS.START_HOUR)) && (
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-2">Catatan / Alasan</label>
                    <textarea 
                      className="w-full rounded-lg border-slate-300 focus:ring-blue-500 focus:border-blue-500 min-h-[100px]"
                      placeholder="Tulis alasan anda disini..."
                      value={note}
                      onChange={(e) => setNote(e.target.value)}
                    ></textarea>
                  </div>
                )}

                {attendanceType === AttendanceType.OUT && (
                     <div className="text-center py-8">
                        <Clock className="w-16 h-16 text-blue-200 mx-auto mb-4" />
                        <p className="text-lg text-slate-600">Konfirmasi jam pulang: <span className="font-bold text-slate-900">{new Date().toLocaleTimeString()}</span></p>
                     </div>
                )}

                <button 
                  onClick={handleSubmit}
                  disabled={isProcessing}
                  className="w-full bg-blue-600 hover:bg-blue-700 text-white py-3 rounded-xl font-semibold shadow-lg shadow-blue-600/20 transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                >
                  {isProcessing ? (
                    <>Loading...</>
                  ) : (
                    <>Kirim Absensi</>
                  )}
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  };

  const renderHistory = () => (
      <div className="animate-in fade-in duration-500">
        <div className="flex items-center justify-between mb-6">
            <h2 className="text-2xl font-bold text-slate-800">Riwayat Absensi</h2>
            <button onClick={() => setCurrentView('dashboard')} className="text-sm text-blue-600 hover:underline">Kembali ke Dashboard</button>
        </div>
        
        <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
            <div className="overflow-x-auto">
                <table className="w-full text-left text-sm text-slate-600">
                    <thead className="bg-slate-50 text-xs uppercase font-semibold text-slate-500">
                        <tr>
                            <th className="p-4">Karyawan</th>
                            <th className="p-4">Tipe</th>
                            <th className="p-4">Waktu</th>
                            <th className="p-4">Catatan</th>
                            <th className="p-4">Analisa AI</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                        {records.map(r => (
                            <tr key={r.id} className="hover:bg-slate-50">
                                <td className="p-4 font-medium text-slate-900">{r.employeeName}</td>
                                <td className="p-4">
                                    <span className={`px-2 py-1 rounded-full text-xs font-bold
                                        ${r.type === AttendanceType.IN ? 'bg-green-100 text-green-700' : 
                                          r.type === AttendanceType.OUT ? 'bg-slate-100 text-slate-700' :
                                          r.type === AttendanceType.LATE ? 'bg-red-100 text-red-700' :
                                          r.type === AttendanceType.OVERTIME ? 'bg-purple-100 text-purple-700' : 'bg-yellow-100 text-yellow-700'
                                        }
                                    `}>
                                        {r.type}
                                    </span>
                                </td>
                                <td className="p-4">
                                    <div>{formatDate(r.timestamp)}</div>
                                    <div className="text-xs text-slate-400">{formatTime(r.timestamp)}</div>
                                </td>
                                <td className="p-4 truncate max-w-[200px]">{r.note || '-'}</td>
                                <td className="p-4 italic text-slate-500 max-w-[200px]">{r.aiAnalysis || '-'}</td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </div>
      </div>
  );

  // --- Main Render ---
  return (
    <div className="min-h-screen bg-slate-50 pb-20 md:pb-0">
      
      {/* Mobile Navigation (Top) */}
      <nav className="bg-white border-b border-slate-200 px-6 py-4 sticky top-0 z-10">
        <div className="max-w-5xl mx-auto flex justify-between items-center">
            <div className="flex items-center gap-2">
                <div className="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center text-white font-bold">OG</div>
                <span className="font-bold text-slate-800">OfficeGuard</span>
            </div>
            {currentView !== 'dashboard' && (
                 <button onClick={() => {setCurrentView('dashboard'); resetForm();}} className="p-2 hover:bg-slate-100 rounded-full">
                    <X className="w-5 h-5 text-slate-500" />
                 </button>
            )}
        </div>
      </nav>

      {/* Content */}
      <main className="max-w-5xl mx-auto p-6">
        {currentView === 'dashboard' && renderDashboard()}
        {currentView === 'attendance' && renderAttendanceForm()}
        {currentView === 'history' && renderHistory()}
      </main>

    </div>
  );
};

export default App;
