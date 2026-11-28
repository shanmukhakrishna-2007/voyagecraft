import { useState, useRef, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  QrCode, Camera, AlertTriangle, XCircle, CheckCircle2,
  RefreshCw, ArrowLeft, History, Search, MapPin, User, Calendar
} from 'lucide-react';
import client, { getApiErrorMessage } from '../../shared/api/client';
import useAuthStore from '../../shared/store/authStore';

export function TicketVerifyPage() {
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.session?.user);

  // Input states
  const [pnrInput, setPnrInput] = useState('');
  const [qrDataInput, setQrDataInput] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');

  // Scanner states
  const [isScanning, setIsScanning] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const videoRef = useRef(null);
  const streamRef = useRef(null);

  // Audit history of scans in current session
  const [scanHistory, setScanHistory] = useState([]);

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    setIsScanning(false);
  }, []);

  // Stop camera stream on unmount
  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, [stopCamera]);

  const startCamera = async () => {
    setCameraError('');
    setIsScanning(true);

    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        throw new Error('Webcam media devices API not available on this browser.');
      }

      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.play();
      }

      // If browser supports native BarcodeDetector API
      if ('BarcodeDetector' in window) {
        const barcodeDetector = new window.BarcodeDetector({ formats: ['qr_code'] });
        const intervalId = setInterval(async () => {
          if (!videoRef.current || videoRef.current.readyState < 2) return;
          try {
            const barcodes = await barcodeDetector.detect(videoRef.current);
            if (barcodes.length > 0) {
              const rawValue = barcodes[0].rawValue;
              clearInterval(intervalId);
              stopCamera();
              handleVerify({ qrData: rawValue });
            }
          } catch {
            // ignore frame read errors
          }
        }, 500);
      }
    } catch (err) {
      setCameraError(err.message || 'Could not access camera.');
      setIsScanning(false);
    }
  };

  const handleVerify = async (payload) => {
    const finalPnr = payload?.pnr !== undefined ? payload.pnr : pnrInput.trim();
    const finalQrData = payload?.qrData !== undefined ? payload.qrData : qrDataInput.trim();

    if (!finalPnr && !finalQrData) {
      setError('Enter a PNR or scan/paste a QR Code data payload.');
      return;
    }

    setVerifying(true);
    setError('');
    setResult(null);

    try {
      const { data } = await client.post('/api/bookings/verify-ticket', {
        pnr: finalPnr || undefined,
        qrData: finalQrData || undefined,
      });

      setResult(data);

      // Add to session audit log
      setScanHistory((prev) => [
        {
          id: Date.now(),
          timestamp: new Date().toLocaleTimeString('en-IN'),
          pnr: data.pnr || finalPnr || 'N/A',
          verdict: data.verdict,
          mode: data.mode,
          passengers: data.passengerNames?.join(', ') || 'N/A',
        },
        ...prev.slice(0, 9),
      ]);
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setVerifying(false);
    }
  };

  // Sample quick paste helper
  const pasteSamplePnr = () => {
    setPnrInput('VC-AIR-');
    setQrDataInput('');
  };

  const pasteSampleJson = () => {
    setQrDataInput(JSON.stringify({
      pnr: pnrInput || 'VC-SAMPLE-99',
      mode: 'AIRWAY',
      passenger: 'Capt. Rajesh Sharma',
      seats: '12A,12B',
      status: 'CONFIRMED',
    }));
    setPnrInput('');
  };

  return (
    <div className="min-h-screen bg-[#F4F7FB] text-slate-900 font-['Inter']">
      {/* Top Banner Header */}
      <div className="bg-slate-900 text-white border-b border-slate-800">
        <div className="max-w-6xl mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button
              onClick={() => navigate('/admin')}
              className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white transition"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <div className="w-9 h-9 rounded-xl bg-emerald-600 text-white font-bold flex items-center justify-center">
              <QrCode className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-base font-bold font-['Space_Grotesk']">Gate QR Verification Scanner</h1>
                <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                  ANTI-DUPLICATE SHIELD
                </span>
              </div>
              <p className="text-xs text-slate-400">
                Staff Attendant: <span className="text-white font-semibold">{user?.email || 'admin@voyagecraft.com'}</span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <span className="text-xs text-slate-400 hidden sm:inline">
              Real-time PostgreSQL Verification · Port 8080 Gate Check
            </span>
          </div>
        </div>
      </div>

      <main className="max-w-6xl mx-auto px-4 py-8 space-y-6">
        {/* Verification Card Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left: Input & Webcam Scanner (5 cols) */}
          <div className="lg:col-span-5 space-y-5">
            <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold uppercase tracking-wider text-slate-600">Scan or Enter Ticket</h2>
                <button
                  onClick={isScanning ? stopCamera : startCamera}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition ${
                    isScanning
                      ? 'bg-rose-100 text-rose-800 border border-rose-300'
                      : 'bg-slate-900 text-white hover:bg-slate-800'
                  }`}
                >
                  <Camera className="w-3.5 h-3.5" />
                  {isScanning ? 'Close Camera' : 'Live Camera Scanner'}
                </button>
              </div>

              {/* Video Camera View */}
              {isScanning && (
                <div className="relative rounded-2xl overflow-hidden bg-black aspect-video flex items-center justify-center border border-slate-700">
                  <video ref={videoRef} className="w-full h-full object-cover" autoPlay playsInline muted />
                  <div className="absolute inset-0 border-2 border-emerald-400/80 rounded-2xl pointer-events-none flex items-center justify-center">
                    <div className="w-48 h-48 border border-white/50 border-dashed rounded-xl flex items-center justify-center">
                      <span className="text-[11px] text-white/80 font-mono bg-black/60 px-2 py-1 rounded">
                        Align Gate QR
                      </span>
                    </div>
                  </div>
                </div>
              )}

              {cameraError && (
                <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-800">
                  {cameraError} (You can also paste the PNR or QR JSON below)
                </div>
              )}

              {/* Manual PNR Input */}
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-700">1. Booking PNR / Reference</label>
                <div className="flex gap-2">
                  <input
                    value={pnrInput}
                    onChange={(e) => {
                      setPnrInput(e.target.value);
                      if (e.target.value) setQrDataInput('');
                    }}
                    placeholder="e.g. VC-AIR-7890 or PNR"
                    className="flex-1 px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm font-mono font-bold focus:outline-none focus:border-sky-500 uppercase"
                  />
                  <button
                    onClick={() => handleVerify()}
                    disabled={verifying || (!pnrInput && !qrDataInput)}
                    className="px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs flex items-center gap-1.5 shadow-sm disabled:opacity-50 transition"
                  >
                    {verifying ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
                    Verify
                  </button>
                </div>
              </div>

              {/* Raw QR JSON Payload Paste */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold text-slate-700">2. Or Paste Raw QR Code Data</label>
                  <div className="flex gap-2 text-[11px]">
                    <button onClick={pasteSamplePnr} className="text-sky-600 hover:underline">
                      Sample PNR
                    </button>
                    <span>·</span>
                    <button onClick={pasteSampleJson} className="text-sky-600 hover:underline">
                      Sample JSON
                    </button>
                  </div>
                </div>
                <textarea
                  rows={3}
                  value={qrDataInput}
                  onChange={(e) => {
                    setQrDataInput(e.target.value);
                    if (e.target.value) setPnrInput('');
                  }}
                  placeholder='{"bookingId":"...","pnr":"...","mode":"AIRWAY"}'
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-mono focus:outline-none focus:border-sky-500"
                />
              </div>

              <button
                onClick={() => handleVerify()}
                disabled={verifying || (!pnrInput && !qrDataInput)}
                className="w-full py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center justify-center gap-2 shadow-md transition disabled:opacity-50"
              >
                {verifying ? <RefreshCw className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
                Run Gate Scan Check
              </button>

              {error && (
                <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 font-semibold">
                  {error}
                </div>
              )}
            </div>

            {/* Session Scan History Table */}
            <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                  <History className="w-3.5 h-3.5" /> Recent Gate Scans
                </span>
                <span className="text-[10px] text-slate-400">Live Session Audit</span>
              </div>

              {scanHistory.length === 0 ? (
                <p className="text-xs text-slate-400 py-2">No scans performed yet in this session.</p>
              ) : (
                <div className="divide-y divide-slate-100 text-xs">
                  {scanHistory.map((item) => (
                    <div key={item.id} className="py-2 flex items-center justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-1.5 font-bold">
                          <span className="font-mono">{item.pnr}</span>
                          <span className="text-[10px] text-slate-400">({item.mode || 'TRIP'})</span>
                        </div>
                        <p className="text-[11px] text-slate-500 truncate max-w-xs">{item.passengers}</p>
                      </div>
                      <div className="text-right">
                        <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                          item.verdict === 'VALID'
                            ? 'bg-emerald-100 text-emerald-800'
                            : item.verdict === 'ALREADY_USED'
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-rose-100 text-rose-800'
                        }`}>
                          {item.verdict}
                        </span>
                        <p className="text-[10px] text-slate-400 mt-0.5">{item.timestamp}</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Right: Judge-Friendly Verdict Banner (7 cols) */}
          <div className="lg:col-span-7">
            {!result ? (
              <div className="rounded-3xl border-2 border-dashed border-slate-200 bg-white/60 p-12 text-center text-slate-400 space-y-3 h-full flex flex-col items-center justify-center">
                <QrCode className="w-12 h-12 text-slate-300" />
                <h3 className="font-['Space_Grotesk'] text-lg font-bold text-slate-600">
                  Ready for Gate Scan
                </h3>
                <p className="text-xs text-slate-500 max-w-md">
                  Aim the camera at the passenger’s digital ticket or paste their PNR / QR code payload. Instant anti-duplicate verdict will appear here.
                </p>
              </div>
            ) : result.verdict === 'VALID' ? (
              /* VALID VERDICT BANNER (GREEN) */
              <div className="rounded-3xl border-4 border-emerald-500 bg-emerald-50/90 p-8 shadow-xl text-slate-900 space-y-6">
                <div className="flex items-start justify-between gap-4 border-b border-emerald-200 pb-5">
                  <div className="flex items-start gap-4">
                    <div className="w-14 h-14 rounded-2xl bg-emerald-600 text-white flex items-center justify-center shrink-0 shadow-md">
                      <CheckCircle2 className="w-8 h-8" />
                    </div>
                    <div>
                      <span className="px-2.5 py-0.5 rounded-full bg-emerald-200 text-emerald-900 font-bold text-[11px] uppercase tracking-wider">
                        PASSENGER CLEARED
                      </span>
                      <h2 className="text-2xl font-bold font-['Space_Grotesk'] text-emerald-950 mt-1">
                        VALID BOARDING PASS
                      </h2>
                      <p className="text-xs text-emerald-800">
                        {result.message || 'Check-in successfully stamped in database.'}
                      </p>
                    </div>
                  </div>

                  <div className="text-right">
                    <span className="text-[10px] uppercase font-bold text-emerald-700">Booking Reference</span>
                    <p className="text-2xl font-mono font-bold text-emerald-950">{result.pnr}</p>
                    <span className="px-3 py-1 rounded-full bg-emerald-600 text-white font-bold text-xs">
                      1st SCAN OK
                    </span>
                  </div>
                </div>

                {/* Ticket Details Grid */}
                <div className="grid grid-cols-2 gap-4 text-xs">
                  <div className="rounded-2xl bg-white/80 p-3.5 border border-emerald-200">
                    <p className="font-semibold text-slate-500 uppercase flex items-center gap-1">
                      <User className="w-3.5 h-3.5 text-emerald-600" /> Lead Passenger(s)
                    </p>
                    <p className="text-sm font-bold text-slate-900 mt-1">
                      {result.passengerNames?.length ? result.passengerNames.join(', ') : 'Valued Passenger'}
                    </p>
                  </div>

                  <div className="rounded-2xl bg-white/80 p-3.5 border border-emerald-200">
                    <p className="font-semibold text-slate-500 uppercase">Allocated Seat(s)</p>
                    <div className="flex flex-wrap gap-1 mt-1">
                      {(result.seats || []).map((seat, i) => (
                        <span key={i} className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white font-mono font-bold text-xs">
                          {seat}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="rounded-2xl bg-white/80 p-3.5 border border-emerald-200">
                    <p className="font-semibold text-slate-500 uppercase flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 text-emerald-600" /> Route &amp; Mode
                    </p>
                    <p className="text-sm font-bold text-slate-900 mt-1">
                      {result.mode} · {result.origin || 'Start'} → {result.destination || 'End'}
                    </p>
                  </div>

                  <div className="rounded-2xl bg-white/80 p-3.5 border border-emerald-200">
                    <p className="font-semibold text-slate-500 uppercase flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5 text-emerald-600" /> Stamped Check-In
                    </p>
                    <p className="text-xs font-bold text-slate-900 mt-1">
                      {result.checkedInAt ? new Date(result.checkedInAt).toLocaleString('en-IN') : 'Just now (Gate Stamped)'}
                    </p>
                    <p className="text-[11px] text-emerald-700">Verified by: {result.checkedInBy || user?.email}</p>
                  </div>
                </div>

                <div className="p-3.5 rounded-2xl bg-emerald-600 text-white text-xs font-semibold flex items-center justify-between">
                  <span>Admit passenger through security gate. Sub-voucher marked as USED.</span>
                  <button
                    onClick={() => setResult(null)}
                    className="px-3 py-1 rounded-lg bg-white text-emerald-900 text-xs font-bold hover:bg-emerald-50 transition"
                  >
                    Scan Next Ticket
                  </button>
                </div>
              </div>
            ) : result.verdict === 'ALREADY_USED' ? (
              /* ALREADY USED VERDICT BANNER (RED) */
              <div className="rounded-3xl border-4 border-red-500 bg-red-50 p-8 shadow-xl text-slate-900 space-y-6">
                <div className="flex items-start justify-between gap-4 border-b border-red-200 pb-5">
                  <div className="flex items-start gap-4">
                    <div className="w-14 h-14 rounded-2xl bg-red-600 text-white flex items-center justify-center shrink-0 shadow-md">
                      <AlertTriangle className="w-8 h-8" />
                    </div>
                    <div>
                      <span className="px-2.5 py-0.5 rounded-full bg-red-200 text-red-900 font-bold text-[11px] uppercase tracking-wider">
                        SECURITY ALERT: DUPLICATE SCAN
                      </span>
                      <h2 className="text-2xl font-bold font-['Space_Grotesk'] text-red-950 mt-1">
                        TICKET ALREADY USED
                      </h2>
                      <p className="text-xs text-red-800">
                        {result.message || 'This ticket has already been presented and stamped at the gate.'}
                      </p>
                    </div>
                  </div>

                  <div className="text-right">
                    <span className="text-[10px] uppercase font-bold text-red-700">PNR</span>
                    <p className="text-2xl font-mono font-bold text-red-950">{result.pnr}</p>
                    <span className="px-3 py-1 rounded-full bg-red-600 text-white font-bold text-xs">
                      DENY BOARDING
                    </span>
                  </div>
                </div>

                {/* Audit Evidence */}
                <div className="rounded-2xl bg-white p-4 border border-red-300 space-y-2 text-xs">
                  <p className="font-bold text-red-900 uppercase tracking-wider text-[11px]">
                    Initial Check-in Evidence Record
                  </p>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <p className="text-slate-500">First Scanned At:</p>
                      <p className="font-bold text-slate-900 mt-0.5">
                        {result.checkedInAt ? new Date(result.checkedInAt).toLocaleString('en-IN') : 'Prior scan timestamp logged'}
                      </p>
                    </div>
                    <div>
                      <p className="text-slate-500">First Scanned By:</p>
                      <p className="font-bold text-slate-900 mt-0.5">
                        {result.checkedInBy || 'Gate Staff'}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="p-3.5 rounded-2xl bg-red-700 text-white text-xs font-semibold flex items-center justify-between">
                  <span>Do not permit entry. Request passenger to present original ticket proof.</span>
                  <button
                    onClick={() => setResult(null)}
                    className="px-3 py-1 rounded-lg bg-white text-red-900 text-xs font-bold hover:bg-red-50 transition"
                  >
                    Dismiss &amp; Next
                  </button>
                </div>
              </div>
            ) : (
              /* CANCELLED OR INVALID VERDICT (RED) */
              <div className="rounded-3xl border-4 border-red-400 bg-red-50 p-8 shadow-xl text-slate-900 space-y-6">
                <div className="flex items-start justify-between gap-4 border-b border-red-200 pb-5">
                  <div className="flex items-start gap-4">
                    <div className="w-14 h-14 rounded-2xl bg-red-500 text-white flex items-center justify-center shrink-0">
                      <XCircle className="w-8 h-8" />
                    </div>
                    <div>
                      <span className="px-2.5 py-0.5 rounded-full bg-red-200 text-red-900 font-bold text-[11px] uppercase tracking-wider">
                        ENTRY REJECTED
                      </span>
                      <h2 className="text-2xl font-bold font-['Space_Grotesk'] text-red-950 mt-1">
                        {result.verdict === 'CANCELLED' ? 'TICKET IS CANCELLED' : 'INVALID TICKET REFERENCE'}
                      </h2>
                      <p className="text-xs text-red-800">
                        {result.message || 'No valid active booking found matching this reference.'}
                      </p>
                    </div>
                  </div>

                  <div className="text-right">
                    <span className="px-3 py-1 rounded-full bg-red-600 text-white font-bold text-xs">
                      {result.verdict}
                    </span>
                  </div>
                </div>

                <div className="p-3.5 rounded-2xl bg-slate-900 text-white text-xs font-semibold flex items-center justify-between">
                  <span>Refer passenger to VoyageCraft Help Desk / Customer Support.</span>
                  <button
                    onClick={() => setResult(null)}
                    className="px-3 py-1 rounded-lg bg-white text-slate-900 text-xs font-bold hover:bg-slate-100 transition"
                  >
                    Scan Next Ticket
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}

export default TicketVerifyPage;
