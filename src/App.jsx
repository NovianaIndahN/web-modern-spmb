import React, { useState, useEffect } from 'react';
import 'bootstrap/dist/css/bootstrap.min.css';

function App() {
  const [activeTab, setActiveTab] = useState('form');

  // State Form Pendaftaran
  const [formData, setFormData] = useState({
    namaLengkap: '',
    email: '',
    jurusan: 'RPL',
    password: '',
    captchaJawaban: ''
  });
  const [fileFoto, setFileFoto] = useState(null);

  // State Lihat/Sembunyikan Password
  const [showPassword, setShowPassword] = useState(false);
  const [showAdminPassword, setShowAdminPassword] = useState(false);

  // State CAPTCHA Acak
  const [angka1, setAngka1] = useState(3);
  const [angka2, setAngka2] = useState(4);

  // State Data & UI
  const [listPendaftar, setListPendaftar] = useState([]);
  const [pendaftarTerakhir, setPendaftarTerakhir] = useState(null);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(false);

  // State Session & RBAC Admin
  const [adminToken, setAdminToken] = useState(sessionStorage.getItem('adminToken') || '');
  const [loginData, setLoginData] = useState({ username: '', password: '' });
  const [adminLogs, setAdminLogs] = useState('');
  const [adminMsg, setAdminMsg] = useState('');

  // State Edit Data Siswa di Panel Admin
  const [editSiswaData, setEditSiswaData] = useState(null);

  const buatCaptchaBaru = () => {
    setAngka1(Math.floor(Math.random() * 9) + 1);
    setAngka2(Math.floor(Math.random() * 9) + 1);
  };

  const fetchPendaftar = async () => {
    try {
      const response = await fetch('http://localhost:3000/api/pendaftar');
      const data = await response.json();
      setListPendaftar(data);
    } catch (err) {
      console.error('Gagal mengambil data:', err);
    }
  };

  useEffect(() => {
    fetchPendaftar();
    buatCaptchaBaru();
  }, []);

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const payload = new FormData();
      payload.append('namaLengkap', formData.namaLengkap);
      payload.append('email', formData.email);
      payload.append('jurusan', formData.jurusan);
      payload.append('password', formData.password);
      payload.append('captchaJawaban', formData.captchaJawaban);
      payload.append('captchaKunci', angka1 + angka2);
      if (fileFoto) {
        payload.append('foto', fileFoto);
      }

      const response = await fetch('http://localhost:3000/api/register', {
        method: 'POST',
        headers: {
          'x-csrf-token': 'SPMB-SECURE-2026'
        },
        body: payload,
      });

      const data = await response.json();

      if (response.ok) {
        setPendaftarTerakhir(data.dataPendaftar);
        setListPendaftar((prev) => [...prev, data.dataPendaftar]);
        setFormData({ namaLengkap: '', email: '', jurusan: 'RPL', password: '', captchaJawaban: '' });
        setFileFoto(null);
        setShowPassword(false);
        buatCaptchaBaru();
        setActiveTab('kartu'); 
      } else {
        setError(data.error || 'Registrasi gagal.');
        buatCaptchaBaru();
      }
    } catch (err) {
      setError('Koneksi terputus: Tidak dapat terhubung ke server Backend.');
    } finally {
      setLoading(false);
    }
  };

  // Fungsi Login Admin (Session & RBAC)
  const handleAdminLogin = async (e) => {
    e.preventDefault();
    setAdminMsg('');
    try {
      const res = await fetch('http://localhost:3000/api/admin/login', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-csrf-token': 'SPMB-SECURE-2026'
        },
        body: JSON.stringify(loginData)
      });
      const data = await res.json();
      if (res.ok) {
        sessionStorage.setItem('adminToken', data.sessionToken);
        setAdminToken(data.sessionToken);
        setLoginData({ username: '', password: '' });
        setAdminMsg('');
        fetchLogs(data.sessionToken);
        fetchPendaftar();
      } else {
        setAdminMsg(data.error);
      }
    } catch (err) {
      setAdminMsg('Gagal terhubung ke server.');
    }
  };

  const handleLogout = () => {
    sessionStorage.removeItem('adminToken');
    setAdminToken('');
    setAdminLogs('');
    setAdminMsg('');
    setEditSiswaData(null);
  };

  const fetchLogs = async (token = adminToken) => {
    try {
      const res = await fetch('http://localhost:3000/api/admin/logs', {
        headers: { 'x-session-token': token }
      });
      const data = await res.json();
      if (res.ok) setAdminLogs(data.logs);
    } catch (err) {
      console.error(err);
    }
  };

  const handleBackup = async () => {
    try {
      const res = await fetch('http://localhost:3000/api/admin/backup', {
        method: 'POST',
        headers: {
          'x-csrf-token': 'SPMB-SECURE-2026',
          'x-session-token': adminToken
        }
      });
      const data = await res.json();
      setAdminMsg(data.message || data.error);
      fetchLogs();
    } catch (err) {
      setAdminMsg('Gagal melakukan backup.');
    }
  };

  // Fungsi Admin: Update / Edit Status Siswa
  const handleUpdateSiswa = async (e) => {
    e.preventDefault();
    try {
      const res = await fetch(`http://localhost:3000/api/admin/siswa/${String(editSiswaData.id)}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'x-csrf-token': 'SPMB-SECURE-2026',
          'x-session-token': adminToken
        },
        body: JSON.stringify(editSiswaData)
      });
      const data = await res.json();
      if (res.ok) {
        setAdminMsg(data.message);
        setEditSiswaData(null);
        fetchPendaftar();
        fetchLogs();
      } else {
        setAdminMsg(data.error);
      }
    } catch (err) {
      setAdminMsg('Gagal mengupdate data siswa.');
    }
  };

  // Fungsi Admin: Hapus Siswa
  const handleDeleteSiswa = async (id) => {
    if (!window.confirm('Yakin ingin menghapus data siswa ini?')) return;
    try {
      const res = await fetch(`http://localhost:3000/api/admin/siswa/${String(id)}`, {
        method: 'DELETE',
        headers: {
          'x-csrf-token': 'SPMB-SECURE-2026',
          'x-session-token': adminToken
        }
      });
      const data = await res.json();
      if (res.ok) {
        setAdminMsg(data.message);
        fetchPendaftar();
        fetchLogs();
      } else {
        setAdminMsg(data.error);
      }
    } catch (err) {
      setAdminMsg('Gagal menghapus siswa.');
    }
  };

  return (
    <div style={{ backgroundColor: '#FBE4D5', minHeight: '100vh', color: '#6E463B' }} className="py-5">
      <div className="container" style={{ maxWidth: activeTab === 'admin' ? '950px' : '850px' }}>
        
        {/* HEADER BERSIH TANPA DERETAN TOMBOL TAB */}
        <div className="pb-3 mb-4 text-center" style={{ borderBottom: '2px solid #F4B89C' }}>
          <h2 className="fw-bold mb-1" style={{ color: '#6E463B' }}>
            Portal Pendaftaran SPMB Online
          </h2>
          <p className="mb-0 text-muted small">
            - Tahun Ajaran 2026/2027
          </p>
        </div>

        {/* HALAMAN 1: FORMULIR PENDAFTARAN */}
        {activeTab === 'form' && (
          <div
            className="card shadow-sm rounded-4 p-4 mx-auto"
            style={{
              maxWidth: '600px',
              backgroundColor: '#FFF8F3',
              border: '1px solid #F4B89C',
              borderTop: '5px solid #E78D70',
            }}
          >
            <h4 className="fw-bold mb-3 text-center" style={{ color: '#6E463B' }}>Formulir Calon Siswa Baru</h4>
            
            {error && (
              <div className="alert alert-danger mb-4 rounded-3 border-0 bg-danger text-white py-2 small">
                <strong>Pendaftaran Gagal:</strong> {error}
              </div>
            )}

            <form onSubmit={handleSubmit}>
              <div className="mb-3">
                <label className="form-label fw-semibold">Nama Lengkap</label>
                <input
                  type="text"
                  className="form-control"
                  name="namaLengkap"
                  value={formData.namaLengkap}
                  onChange={handleChange}
                  required
                />
              </div>

              <div className="mb-3">
                <label className="form-label fw-semibold">Email Aktif</label>
                <input
                  type="email"
                  className="form-control"
                  name="email"
                  value={formData.email}
                  onChange={handleChange}
                  required
                />
              </div>

              <div className="mb-3">
                <label className="form-label fw-semibold">Pilihan Kompetensi Keahlian</label>
                <select className="form-select" name="jurusan" value={formData.jurusan} onChange={handleChange}>
                  <option value="RPL">Rekayasa Perangkat Lunak (RPL)</option>
                  <option value="TKJ">Teknik Komputer & Jaringan (TKJ)</option>
                  <option value="MM">Multimedia / DKV</option>
                </select>
              </div>

              <div className="mb-3">
                <label className="form-label fw-semibold">Upload Pas Foto (Maks 2MB)</label>
                <input
                  type="file"
                  className="form-control"
                  accept="image/png, image/jpeg"
                  onChange={(e) => setFileFoto(e.target.files[0])}
                />
              </div>

              {/* PASSWORD DENGAN TOMBOL MATA (LIHAT / SEMBUNYIKAN) */}
              <div className="mb-3">
                <label className="form-label fw-semibold">Password Akun</label>
                <div className="input-group">
                  <input
                    type={showPassword ? "text" : "password"}
                    className="form-control"
                    name="password"
                    value={formData.password}
                    onChange={handleChange}
                    required
                  />
                  <button
                    type="button"
                    className="btn btn-outline-secondary"
                    onClick={() => setShowPassword(!showPassword)}
                  >
                    {showPassword ? '🙈' : '👁️'}
                  </button>
                </div>
              </div>

              <div className="mb-4 p-3 rounded-3" style={{ backgroundColor: '#FBE4D5' }}>
                <label className="form-label fw-semibold mb-1">Berapa hasil {angka1} + {angka2}?</label>
                <input
                  type="number"
                  className="form-control"
                  name="captchaJawaban"
                  value={formData.captchaJawaban}
                  onChange={handleChange}
                  placeholder="Ketik angka hasil penjumlahan"
                  required
                />
              </div>

              <button
                type="submit"
                className="btn w-100 py-2 fw-semibold shadow-sm"
                style={{ backgroundColor: '#E78D70', color: '#FFF8F3', border: 'none' }}
                disabled={loading}
              >
                {loading ? 'Memproses & Mengamankan Data...' : 'Daftar Sekarang'}
              </button>
            </form>

            {/* TOMBOL PANEL ADMIN DI PALING BAWAH HALAMAN FORMULIR */}
            <div className="mt-4 pt-3 border-top text-center">
              <button
                type="button"
                className="btn btn-sm fw-semibold px-3"
                style={{
                  backgroundColor: 'transparent',
                  color: '#6E463B',
                  border: '1px solid #6E463B'
                }}
                onClick={() => {
                  setAdminMsg('');
                  setActiveTab('admin');
                  if (adminToken) fetchLogs();
                }}
              >
                Panel Admin
              </button>
            </div>
          </div>
        )}

        {/* HALAMAN 2: KARTU BUKTI PENDAFTARAN */}
        {activeTab === 'kartu' && pendaftarTerakhir && (
          <div
            className="card shadow rounded-4 p-4 mx-auto"
            style={{ maxWidth: '650px', backgroundColor: '#FFFFFF', border: '2px dashed #E78D70' }}
          >
            <div className="text-center pb-3 border-bottom mb-3">
              <span className={`badge px-3 py-2 mb-2 ${
                pendaftarTerakhir.status === 'Diterima' ? 'bg-success' :
                pendaftarTerakhir.status === 'Tidak Diterima' ? 'bg-danger' : 'bg-warning text-dark'
              }`}>
                Status: {pendaftarTerakhir.status}
              </span>
              <h4 className="fw-bold text-dark">KARTU BUKTI PENDAFTARAN SPMB</h4>
            </div>

            <div className="d-flex justify-content-between align-items-center mb-3">
              <div>
                <span className="text-muted small d-block">Nomor Pendaftaran:</span>
                <strong className="text-primary fs-5">{pendaftarTerakhir.noPendaftaran}</strong>
              </div>
              {pendaftarTerakhir.fotoUrl && (
                <img
                  src={pendaftarTerakhir.fotoUrl}
                  alt="Pas Foto"
                  style={{ width: '80px', height: '100px', objectFit: 'cover', borderRadius: '8px', border: '1px solid #ddd' }}
                />
              )}
            </div>

            <table className="table table-bordered mb-4">
              <tbody>
                <tr>
                  <th className="bg-light" style={{ width: '35%' }}>Nama Lengkap</th>
                  <td>{pendaftarTerakhir.namaLengkap}</td>
                </tr>
                <tr>
                  <th className="bg-light">Email Aktif</th>
                  <td>{pendaftarTerakhir.email}</td>
                </tr>
                <tr>
                  <th className="bg-light">Pilihan Jurusan</th>
                  <td><span className="badge bg-secondary">{pendaftarTerakhir.jurusan}</span></td>
                </tr>
                <tr>
                  <th className="bg-light">Bcrypt Password Hash</th>
                  <td><small className="font-monospace text-muted text-break">{pendaftarTerakhir.password_setelah_di_hash}</small></td>
                </tr>
              </tbody>
            </table>

            {/* BAGIAN PALING BAWAH KARTU: TOMBOL KE DAFTAR SISWA, CETAK, & DAFTAR LAGI */}
            <div className="d-flex flex-wrap gap-2 justify-content-between align-items-center pt-2 border-top">
              <button
                className="btn btn-outline-secondary btn-sm px-3"
                onClick={() => setActiveTab('form')}
              >
                ← Daftar Lagi
              </button>

              <div className="d-flex gap-2">
                <button
                  className="btn btn-sm px-3 fw-semibold"
                  style={{ backgroundColor: '#6E463B', color: '#FFF8F3' }}
                  onClick={() => setActiveTab('daftar')}
                >
                  Daftar Siswa 
                </button>
                <button
                  className="btn btn-sm px-3 fw-semibold text-white"
                  style={{ backgroundColor: '#E78D70' }}
                  onClick={() => window.print()}
                >
                  Cetak Kartu
                </button>
              </div>
            </div>
          </div>
        )}

        {/* HALAMAN 3: TABEL DAFTAR SISWA */}
        {activeTab === 'daftar' && (
          <div className="card shadow-sm rounded-4 p-4" style={{ backgroundColor: '#FFF8F3', border: '1px solid #F4B89C', borderTop: '5px solid #E78D70' }}>
            <div className="d-flex justify-content-between align-items-center mb-3">
              <h5 className="fw-bold mb-0">Data Seluruh Calon Siswa Terdaftar</h5>
              <button
                className="btn btn-sm fw-semibold"
                style={{ backgroundColor: '#E78D70', color: '#FFF8F3' }}
                onClick={() => setActiveTab('form')}
              >
                ← Kembali ke Formulir
              </button>
            </div>

            <div className="table-responsive">
              <table className="table table-hover align-middle mb-0">
                <thead style={{ backgroundColor: '#FBE4D5' }}>
                  <tr>
                    <th>Foto</th>
                    <th>No. Pendaftaran</th>
                    <th>Nama Lengkap</th>
                    <th>Jurusan</th>
                    <th>Status Seleksi</th>
                  </tr>
                </thead>
                <tbody>
                  {listPendaftar.map((siswa) => (
                    <tr key={siswa.id}>
                      <td>
                        {siswa.fotoUrl ? (
                          <img src={siswa.fotoUrl} alt="Foto" style={{ width: '40px', height: '40px', objectFit: 'cover', borderRadius: '50%' }} />
                        ) : (
                          <span className="badge bg-light text-dark">No Foto</span>
                        )}
                      </td>
                      <td className="fw-semibold text-primary">{siswa.noPendaftaran}</td>
                      <td>{siswa.namaLengkap}</td>
                      <td><span className="badge bg-secondary">{siswa.jurusan}</span></td>
                      <td>
                        <span className={`badge ${
                          siswa.status === 'Diterima' ? 'bg-success' :
                          siswa.status === 'Tidak Diterima' ? 'bg-danger' : 'bg-warning text-dark'
                        }`}>
                          {siswa.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* HALAMAN 4: PANEL ADMIN */}
        {activeTab === 'admin' && (
          <div className="card shadow-sm rounded-4 p-4 mx-auto" style={{ backgroundColor: '#FFF8F3', border: '1px solid #6E463B' }}>
            {!adminToken ? (
              <form onSubmit={handleAdminLogin} style={{ maxWidth: '400px', margin: '0 auto' }}>
                <div className="d-flex justify-content-between align-items-center mb-3 pb-2 border-bottom">
                  <h5 className="fw-bold mb-0">Login Panel Admin</h5>
                  <button
                    type="button"
                    className="btn btn-sm btn-outline-secondary"
                    onClick={() => { setAdminMsg(''); setActiveTab('form'); }}
                  >
                    ← Kembali
                  </button>
                </div>
                
                {adminMsg && !adminMsg.includes('berhasil') && (
                  <div className="alert alert-danger py-2 small mb-3">{adminMsg}</div>
                )}
                
                <div className="mb-3">
                  <label className="form-label small fw-semibold">Username Admin</label>
                  <input type="text" className="form-control" value={loginData.username} onChange={(e) => setLoginData({ ...loginData, username: e.target.value })} required />
                </div>
                
                <div className="mb-3">
                  <label className="form-label small fw-semibold">Password</label>
                  <div className="input-group">
                    <input
                      type={showAdminPassword ? "text" : "password"}
                      className="form-control"
                      value={loginData.password}
                      onChange={(e) => setLoginData({ ...loginData, password: e.target.value })}
                      required
                    />
                    <button
                      type="button"
                      className="btn btn-outline-secondary btn-sm"
                      onClick={() => setShowAdminPassword(!showAdminPassword)}
                    >
                      {showAdminPassword ? '🙈' : '👁️'}
                    </button>
                  </div>
                </div>

                <button type="submit" className="btn w-100 text-white fw-semibold" style={{ backgroundColor: '#6E463B' }}>Masuk sebagai Admin</button>
              </form>
            ) : (
              <div>
                <div className="d-flex justify-content-between align-items-center mb-3 pb-2 border-bottom">
                  <h5 className="fw-bold mb-0">Dashboard Manajemen & Keamanan Admin</h5>
                  <div className="d-flex gap-2">
                    <button className="btn btn-sm btn-outline-secondary" onClick={() => { setAdminMsg(''); setActiveTab('form'); }}>← Formulir</button>
                    <button className="btn btn-sm btn-outline-danger" onClick={() => { setAdminMsg(''); handleLogout(); }}>Logout Sesi</button>
                  </div>
                </div>

                {adminMsg && <div className="alert alert-info py-2 small">{adminMsg}</div>}

                {/* FORM EDIT / KELOLA STATUS SISWA */}
                {editSiswaData && (
                  <div className="card p-3 mb-4 border-warning bg-white shadow-sm">
                    <h6 className="fw-bold text-dark mb-3">Edit Data & Status Seleksi Siswa</h6>
                    <form onSubmit={handleUpdateSiswa}>
                      <div className="row g-2 mb-2">
                        <div className="col-md-4">
                          <label className="form-label small">Nama Lengkap</label>
                          <input
                            type="text"
                            className="form-control form-control-sm"
                            value={editSiswaData.namaLengkap}
                            onChange={(e) => setEditSiswaData({ ...editSiswaData, namaLengkap: e.target.value })}
                            required
                          />
                        </div>
                        <div className="col-md-4">
                          <label className="form-label small">Email</label>
                          <input
                            type="email"
                            className="form-control form-control-sm"
                            value={editSiswaData.email}
                            onChange={(e) => setEditSiswaData({ ...editSiswaData, email: e.target.value })}
                            required
                          />
                        </div>
                        <div className="col-md-4">
                          <label className="form-label small">Status Seleksi</label>
                          <select
                            className="form-select form-select-sm"
                            value={editSiswaData.status}
                            onChange={(e) => setEditSiswaData({ ...editSiswaData, status: e.target.value })}
                          >
                            <option value="Terdaftar">Terdaftar</option>
                            <option value="Diterima">Diterima</option>
                            <option value="Tidak Diterima">Tidak Diterima</option>
                          </select>
                        </div>
                      </div>
                      <div className="d-flex gap-2 justify-content-end">
                        <button type="button" className="btn btn-sm btn-secondary" onClick={() => setEditSiswaData(null)}>Batal</button>
                        <button type="submit" className="btn btn-sm btn-primary">Simpan Perubahan</button>
                      </div>
                    </form>
                  </div>
                )}

                {/* TABEL MANAJEMEN SISWA (EDIT, HAPUS, UBAH STATUS) */}
                <div className="mb-4">
                  <h6 className="fw-bold mb-2">1. Manajemen Data & Status Seleksi Siswa</h6>
                  <div className="table-responsive bg-white rounded-3 p-2 shadow-sm" style={{ maxHeight: '250px', overflowY: 'auto' }}>
                    <table className="table table-sm table-hover align-middle mb-0">
                      <thead className="table-light">
                        <tr>
                          <th>No. Daftar</th>
                          <th>Nama</th>
                          <th>Jurusan</th>
                          <th>Status</th>
                          <th className="text-center">Aksi</th>
                        </tr>
                      </thead>
                      <tbody>
                        {listPendaftar.map((siswa) => (
                          <tr key={siswa.id}>
                            <td className="fw-semibold">{siswa.noPendaftaran}</td>
                            <td>{siswa.namaLengkap}</td>
                            <td><span className="badge bg-secondary">{siswa.jurusan}</span></td>
                            <td>
                              <span className={`badge ${
                                siswa.status === 'Diterima' ? 'bg-success' :
                                siswa.status === 'Tidak Diterima' ? 'bg-danger' : 'bg-warning text-dark'
                              }`}>
                                {siswa.status}
                              </span>
                            </td>
                            <td className="text-center">
                              <button className="btn btn-sm btn-outline-primary py-0 px-2 me-1" onClick={() => setEditSiswaData(siswa)}>Edit</button>
                              <button className="btn btn-sm btn-outline-danger py-0 px-2" onClick={() => handleDeleteSiswa(siswa.id)}>Hapus</button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                <div className="row">
                  <div className="col-md-6 mb-3">
                    <h6 className="fw-bold small">2. Backup Database</h6>
                    <button className="btn btn-sm btn-success fw-semibold" onClick={handleBackup}>Buat Backup Sekarang</button>
                  </div>
                  <div className="col-md-6 mb-3">
                    <div className="d-flex justify-content-between align-items-center mb-1">
                      <h6 className="fw-bold small mb-0">3. Log Aktivitas Server</h6>
                      <button className="btn btn-sm btn-link p-0 text-decoration-none" onClick={() => fetchLogs()}>Refresh Log</button>
                    </div>
                    {/* Kotak log diperbesar menjadi maxHeight 280px */}
                    <pre className="p-2 rounded-3 bg-dark text-success small mb-0" style={{ maxHeight: '280px', overflowY: 'auto' }}>
                      {adminLogs || 'Memuat log...'}
                    </pre>
                  </div>
                </div>

              </div>
            )}
          </div>
        )}

      </div>
    </div>
  );
}

export default App;