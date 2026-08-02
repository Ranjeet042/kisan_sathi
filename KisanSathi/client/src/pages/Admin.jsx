import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { motion } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { Users, ShoppingBag, MessageSquare, Bug, Landmark, Search, X, Check, Clock, AlertCircle, CheckCircle2, XCircle, MessageSquare as TicketIcon, Image as ImageIcon, Eye, Download, Trash2, RefreshCw, Database } from 'lucide-react';
import { getAdminStats, listUsers, setUserActive, getPendingTrainingImages, updatePendingTrainingImage, retrainMLModel, exportDataset, getMLStatus, getDiseaseReports, deleteDiseaseReport, bulkDeleteDiseaseReports, cleanupDiseaseReports, adminDeleteListing } from '../api/admin.js';
import { getAllTickets, adminUpdateTicket } from '../api/support.js';
import { listListings, deleteListing } from '../api/marketplace.js';
import { assetUrl } from '../lib/assetUrl.js';

export default function Admin() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [stats, setStats] = useState(null);
  const [users, setUsers] = useState([]);
  const [q, setQ] = useState('');
  const [tickets, setTickets] = useState([]);
  const [selectedTicket, setSelectedTicket] = useState(null);
  const [ticketFilter, setTicketFilter] = useState('all');
  const [adminResponse, setAdminResponse] = useState('');
  const [activeTab, setActiveTab] = useState('users'); // 'users', 'tickets', 'training', 'marketplace', 'disease-reports'
  const [pendingImages, setPendingImages] = useState([]);
  const [trainingFilter, setTrainingFilter] = useState('pending_training');
  const [selectedImage, setSelectedImage] = useState(null);
  const [marketplaceListings, setMarketplaceListings] = useState([]);
  const [mlStatus, setMlStatus] = useState(null);
  const [retraining, setRetraining] = useState(false);
  const [trainingResults, setTrainingResults] = useState(null);
  const [showTrainingResults, setShowTrainingResults] = useState(false);
  
  // Disease Report Management State
  const [diseaseReports, setDiseaseReports] = useState([]);
  const [diseaseReportFilter, setDiseaseReportFilter] = useState({
    cropSlug: '',
    disease: '',
    minConfidence: '',
    maxConfidence: '',
    hasImage: '',
    olderThanDays: '',
    noResponse: false
  });
  const [selectedDiseaseReports, setSelectedDiseaseReports] = useState([]);
  const [cleanupModal, setCleanupModal] = useState(false);
  const [cleanupCriteria, setCleanupCriteria] = useState({
    olderThanDays: 30,
    lowConfidence: 0.3,
    noImageOnly: false,
    limit: 100
  });

  useEffect(() => { getAdminStats().then(setStats); }, []);
  useEffect(() => { listUsers({ q, limit: 20 }).then((d) => setUsers(d.users)); }, [q]);
  useEffect(() => { fetchTickets(); }, [ticketFilter]);
  useEffect(() => { console.log('selectedTicket changed:', selectedTicket); }, [selectedTicket]);
  useEffect(() => { fetchPendingImages(); }, [trainingFilter]);
  useEffect(() => { if (activeTab === 'marketplace') fetchMarketplaceListings(); }, [activeTab]);
  useEffect(() => { if (activeTab === 'training') fetchMLStatus(); }, [activeTab]);
  useEffect(() => { if (activeTab === 'disease-reports') fetchDiseaseReports(); }, [activeTab, diseaseReportFilter]);

  const fetchTickets = async () => {
    try {
      const params = ticketFilter !== 'all' ? { status: ticketFilter } : {};
      const response = await getAllTickets(params);
      console.log('Tickets fetched:', response);
      setTickets(response.tickets);
    } catch (err) {
      console.error('Failed to fetch tickets:', err);
    }
  };

  const fetchPendingImages = async () => {
    try {
      const params = trainingFilter !== 'all' ? { status: trainingFilter } : {};
      const response = await getPendingTrainingImages(params);
      console.log('Pending images fetched:', response);
      // Handle both response formats: direct array or object with images property
      const images = Array.isArray(response) ? response : (response.images || []);
      setPendingImages(images);
    } catch (err) {
      console.error('Failed to fetch pending images:', err);
      setPendingImages([]);
    }
  };

  const fetchMarketplaceListings = async () => {
    try {
      const response = await listListings({ limit: 50 });
      console.log('Marketplace listings fetched:', response);
      setMarketplaceListings(response.items);
    } catch (err) {
      console.error('Failed to fetch marketplace listings:', err);
    }
  };

  const fetchMLStatus = async () => {
    try {
      const response = await getMLStatus();
      console.log('ML status fetched:', response);
      setMlStatus(response);
    } catch (err) {
      console.error('Failed to fetch ML status:', err);
    }
  };

  const fetchDiseaseReports = async () => {
    try {
      const params = { ...diseaseReportFilter };
      // Remove empty filter values
      Object.keys(params).forEach(key => {
        if (params[key] === '' || params[key] === null || params[key] === undefined) {
          delete params[key];
        }
      });
      
      const response = await getDiseaseReports(params);
      console.log('Disease reports fetched:', response);
      setDiseaseReports(response.reports);
    } catch (err) {
      console.error('Failed to fetch disease reports:', err);
      setDiseaseReports([]);
    }
  };

  const handleDeleteDiseaseReport = async (id) => {
    if (!confirm('Are you sure you want to delete this disease report? This will also delete the image from Cloudinary.')) {
      return;
    }
    
    try {
      await deleteDiseaseReport(id);
      setDiseaseReports(diseaseReports.filter(r => r._id !== id));
      alert('Disease report deleted successfully');
    } catch (err) {
      console.error('Failed to delete disease report:', err);
      alert('Failed to delete disease report');
    }
  };

  const handleBulkDeleteDiseaseReports = async () => {
    if (selectedDiseaseReports.length === 0) {
      alert('Please select at least one report to delete');
      return;
    }
    
    if (!confirm(`Are you sure you want to delete ${selectedDiseaseReports.length} disease reports? This will also delete their images from Cloudinary.`)) {
      return;
    }
    
    try {
      const result = await bulkDeleteDiseaseReports(selectedDiseaseReports);
      alert(`Deleted ${result.results.success} reports, ${result.results.failed} failed`);
      setSelectedDiseaseReports([]);
      fetchDiseaseReports();
    } catch (err) {
      console.error('Failed to bulk delete disease reports:', err);
      alert('Failed to delete disease reports');
    }
  };

  const handleCleanupDiseaseReports = async () => {
    try {
      const result = await cleanupDiseaseReports(cleanupCriteria);
      alert(`Cleanup completed: ${result.results.deleted} deleted, ${result.results.skipped} skipped`);
      setCleanupModal(false);
      fetchDiseaseReports();
    } catch (err) {
      console.error('Failed to cleanup disease reports:', err);
      alert('Failed to cleanup disease reports');
    }
  };

  const toggleDiseaseReportSelection = (id) => {
    setSelectedDiseaseReports(prev => 
      prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]
    );
  };

  const toggleActive = async (u) => {
    const updated = await setUserActive(u._id, !u.isActive);
    setUsers((us) => us.map((x) => (x._id === u._id ? updated : x)));
  };

  const handleUpdateTicket = async (status, response) => {
    try {
      const updated = await adminUpdateTicket(selectedTicket._id, {
        status,
        adminResponse: response
      });
      setTickets(tickets.map(t => t._id === selectedTicket._id ? updated.ticket : t));
      setSelectedTicket(updated.ticket);
      setAdminResponse('');
    } catch (err) {
      console.error('Failed to update ticket:', err);
    }
  };

  const handleUpdateImage = async (status, suggestedClass, reviewNotes) => {
    try {
      const updated = await updatePendingTrainingImage(selectedImage._id, {
        status,
        suggestedClass,
        reviewNotes
      });
      setPendingImages(pendingImages.map(img => img._id === selectedImage._id ? updated : img));
      setSelectedImage(updated);
    } catch (err) {
      console.error('Failed to update image:', err);
    }
  };

  const handleDeleteListing = async (listingId) => {
    if (!confirm('Are you sure you want to delete this listing?')) return;
    try {
      await adminDeleteListing(listingId);
      setMarketplaceListings(marketplaceListings.filter(listing => listing._id !== listingId));
      alert('Marketplace listing deleted successfully');
    } catch (err) {
      console.error('Failed to delete listing:', err);
      alert('Failed to delete listing');
    }
  };

  const handleRetrainML = async () => {
    if (!confirm('Start ML model retraining? This may take several minutes.')) return;
    setRetraining(true);
    setTrainingResults(null);
    setShowTrainingResults(false);
    try {
      const response = await retrainMLModel();
      setTrainingResults(response);
      setShowTrainingResults(true);
      await fetchMLStatus();
      alert('Retraining completed successfully!');
    } catch (err) {
      console.error('Failed to start retraining:', err);
      alert('Failed to start retraining: ' + (err?.response?.data?.error?.message || err?.message));
    } finally {
      setRetraining(false);
    }
  };

  const handleExportDataset = async () => {
    try {
      const response = await exportDataset({ status: trainingFilter });
      const dataStr = JSON.stringify(response.dataset, null, 2);
      const dataBlob = new Blob([dataStr], { type: 'application/json' });
      const url = URL.createObjectURL(dataBlob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `dataset_${trainingFilter}_${new Date().toISOString().split('T')[0]}.json`;
      link.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      console.error('Failed to export dataset:', err);
      alert('Failed to export dataset');
    }
  };

  const handleTicketClick = (ticket) => {
    console.log('Ticket clicked:', ticket);
    console.log('Current selectedTicket before:', selectedTicket);
    setSelectedTicket(ticket);
    console.log('Setting selectedTicket to:', ticket);
  };

  const getStatusIcon = (status) => {
    switch (status) {
      case 'pending': return <Clock className="h-4 w-4 text-amber-500" />;
      case 'in_progress': return <AlertCircle className="h-4 w-4 text-blue-500" />;
      case 'resolved': return <CheckCircle2 className="h-4 w-4 text-emerald-500" />;
      case 'closed': return <XCircle className="h-4 w-4 text-slate-500" />;
      default: return <Clock className="h-4 w-4 text-slate-500" />;
    }
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'pending': return 'bg-amber-100 text-amber-800';
      case 'in_progress': return 'bg-blue-100 text-blue-800';
      case 'resolved': return 'bg-emerald-100 text-emerald-800';
      case 'closed': return 'bg-slate-100 text-slate-800';
      default: return 'bg-slate-100 text-slate-800';
    }
  };

  const cards = stats && [
    { label: t('adminPage.statUsers'), value: stats.users, icon: Users, route: '/admin' },
    { label: t('adminPage.statListings'), value: stats.listings, icon: ShoppingBag, route: '/marketplace' },
    { label: t('adminPage.statChats'), value: stats.chats, icon: MessageSquare, route: '/chat' },
    { label: t('adminPage.statDiseases'), value: stats.diseases, icon: Bug, route: '/disease-detection' },
    { label: t('adminPage.statSchemes'), value: stats.schemes, icon: Landmark, route: '/schemes' },
  ];

  return (
    <div className="space-y-6">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
      >
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900">{t('adminPage.title')}</h1>
      </motion.div>

      {/* Tab Switcher */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.05 }}
        className="flex gap-2 flex-wrap"
      >
        <button
          onClick={() => setActiveTab('users')}
          className={`px-4 sm:px-6 py-2 sm:py-3 rounded-xl font-semibold transition-all ${
            activeTab === 'users'
              ? 'bg-gradient-to-r from-emerald-600 to-emerald-500 text-white shadow-lg'
              : 'bg-white text-slate-600 hover:bg-slate-100'
          }`}
        >
          <Users className="inline h-5 w-5 mr-2" />
          Users
        </button>
        <button
          onClick={() => setActiveTab('tickets')}
          className={`px-4 sm:px-6 py-2 sm:py-3 rounded-xl font-semibold transition-all ${
            activeTab === 'tickets'
              ? 'bg-gradient-to-r from-emerald-600 to-emerald-500 text-white shadow-lg'
              : 'bg-white text-slate-600 hover:bg-slate-100'
          }`}
        >
          <TicketIcon className="inline h-5 w-5 mr-2" />
          Support Tickets
        </button>
        <button
          onClick={() => setActiveTab('training')}
          className={`px-4 sm:px-6 py-2 sm:py-3 rounded-xl font-semibold transition-all ${
            activeTab === 'training'
              ? 'bg-gradient-to-r from-emerald-600 to-emerald-500 text-white shadow-lg'
              : 'bg-white text-slate-600 hover:bg-slate-100'
          }`}
        >
          <ImageIcon className="inline h-5 w-5 mr-2" />
          Training Images
        </button>
        <button
          onClick={() => setActiveTab('marketplace')}
          className={`px-4 sm:px-6 py-2 sm:py-3 rounded-xl font-semibold transition-all ${
            activeTab === 'marketplace'
              ? 'bg-gradient-to-r from-emerald-600 to-emerald-500 text-white shadow-lg'
              : 'bg-white text-slate-600 hover:bg-slate-100'
          }`}
        >
          <ShoppingBag className="inline h-5 w-5 mr-2" />
          Marketplace
        </button>
        <button
          onClick={() => setActiveTab('disease-reports')}
          className={`px-4 sm:px-6 py-2 sm:py-3 rounded-xl font-semibold transition-all ${
            activeTab === 'disease-reports'
              ? 'bg-gradient-to-r from-emerald-600 to-emerald-500 text-white shadow-lg'
              : 'bg-white text-slate-600 hover:bg-slate-100'
          }`}
        >
          <Bug className="inline h-5 w-5 mr-2" />
          Disease Reports
        </button>
      </motion.div>

      {cards && (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="grid gap-4 grid-cols-2 sm:grid-cols-2 lg:grid-cols-5"
        >
          {cards.map(({ label, value, icon: Icon, route }, i) => (
            <motion.div
              key={label}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.15 + i * 0.05 }}
              whileHover={{ y: -8, scale: 1.02 }}
              onClick={() => route && navigate(route)}
              className="rounded-3xl bg-white/80 backdrop-blur-xl p-6 text-center shadow-xl border border-white/50 hover:shadow-2xl transition-all cursor-pointer"
            >
              <div className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-500 to-emerald-600 text-white shadow-lg">
                <Icon size={24} />
              </div>
              <div className="mt-3 text-3xl font-bold text-slate-900">{value}</div>
              <div className="text-xs font-semibold text-slate-500 mt-1">{label}</div>
            </motion.div>
          ))}
        </motion.div>
      )}

      {/* Users Section */}
      {activeTab === 'users' && (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="rounded-3xl bg-white/80 backdrop-blur-xl p-6 shadow-xl border border-white/50"
        >
          <div className="mb-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <h2 className="font-bold text-lg sm:text-xl text-slate-900">{t('adminPage.usersTitle')}</h2>
            <div className="relative w-full sm:w-auto">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-slate-400" />
              <input className="w-full sm:w-64 rounded-2xl border border-slate-300 pl-12 pr-5 py-2.5 text-slate-900 placeholder-slate-400 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 transition-all" placeholder={t('adminPage.searchUsers')} value={q} onChange={(e) => setQ(e.target.value)} />
            </div>
          </div>
          <div className="overflow-x-auto -mx-4 sm:mx-0">
            <div className="px-4 sm:px-0">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-left text-slate-500">
                    <th className="py-3 px-4 font-semibold">Name</th>
                    <th className="py-3 px-4 font-semibold">Email</th>
                    <th className="py-3 px-4 font-semibold">Phone</th>
                    <th className="py-3 px-4 font-semibold">Role</th>
                    <th className="py-3 px-4 font-semibold">Status</th>
                    <th className="py-3 px-4 font-semibold">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {users.map((u) => (
                    <tr key={u._id} className="border-b border-slate-100 hover:bg-slate-50">
                      <td className="py-3 px-4 text-slate-900 font-medium">{u.name}</td>
                      <td className="py-3 px-4 text-slate-600">{u.email}</td>
                      <td className="py-3 px-4 text-slate-600">{u.phone}</td>
                      <td className="py-3 px-4 text-slate-600">{u.role}</td>
                      <td className="py-3 px-4">
                        <span className={`inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-medium ${u.isActive ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-700'}`}>
                          {u.isActive ? <Check className="h-3 w-3" /> : <X className="h-3 w-3" />}
                          {u.isActive ? 'Active' : 'Inactive'}
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        <button onClick={() => toggleActive(u)} className="text-emerald-600 hover:text-emerald-700 font-medium text-xs">
                          {u.isActive ? 'Deactivate' : 'Activate'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {users.length === 0 && <div className="text-center py-8 text-slate-500">No users found</div>}
            </div>
          </div>
        </motion.div>
      )}

      {/* Support Tickets Section */}
      {activeTab === 'tickets' && (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="rounded-3xl bg-white/80 backdrop-blur-xl p-6 shadow-xl border border-white/50"
        >
          <div className="mb-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <h2 className="font-bold text-lg sm:text-xl text-slate-900">Support Tickets</h2>
            <select
              value={ticketFilter}
              onChange={(e) => setTicketFilter(e.target.value)}
              className="w-full sm:w-auto rounded-2xl border border-slate-300 px-4 py-2.5 text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 transition-all"
            >
              <option value="all">All Status</option>
              <option value="pending">Pending</option>
              <option value="in_progress">In Progress</option>
              <option value="resolved">Resolved</option>
              <option value="closed">Closed</option>
            </select>
          </div>

          {selectedTicket ? (
            <div className="space-y-4">
              <button onClick={() => setSelectedTicket(null)} className="text-sm text-slate-600 hover:text-slate-900 mb-4">← Back to tickets</button>
              
              <div className="bg-slate-50 rounded-xl p-4">
                <div className="flex items-start justify-between mb-4">
                  <div>
                    <h3 className="font-bold text-lg text-slate-900">{selectedTicket.subject}</h3>
                    <div className="flex items-center gap-2 mt-2">
                      <span className={`px-3 py-1 rounded-full text-xs font-medium ${getStatusColor(selectedTicket.status)}`}>
                        {getStatusIcon(selectedTicket.status)}
                        {selectedTicket.status}
                      </span>
                      <span className="text-xs text-slate-500">{new Date(selectedTicket.createdAt).toLocaleString()}</span>
                    </div>
                  </div>
                </div>
                
                <div className="grid grid-cols-2 gap-4 mb-4 text-sm">
                  <div>
                    <span className="font-medium text-slate-700">User:</span> {selectedTicket.userName}
                  </div>
                  <div>
                    <span className="font-medium text-slate-700">Email:</span> {selectedTicket.userEmail}
                  </div>
                  <div>
                    <span className="font-medium text-slate-700">Phone:</span> {selectedTicket.userPhone}
                  </div>
                  <div>
                    <span className="font-medium text-slate-700">Priority:</span> {selectedTicket.priority}
                  </div>
                </div>

                <div className="mb-4">
                  <span className="font-medium text-slate-700">Description:</span>
                  <p className="text-slate-600 mt-1">{selectedTicket.description}</p>
                </div>

                {selectedTicket.images && selectedTicket.images.length > 0 && (
                  <div className="mb-4">
                    <span className="font-medium text-slate-700">Attachments:</span>
                    <div className="flex gap-2 mt-2">
                      {selectedTicket.images.map((img, idx) => (
                        <img key={idx} src={assetUrl(img)} alt="Attachment" className="h-20 w-20 object-cover rounded-lg cursor-pointer" onClick={() => window.open(assetUrl(img), '_blank')} />
                      ))}
                    </div>
                  </div>
                )}

                {selectedTicket.adminResponse && (
                  <div className="bg-emerald-50 border border-emerald-200 rounded-lg p-4 mb-4">
                    <span className="font-medium text-emerald-900">Admin Response:</span>
                    <p className="text-emerald-800 mt-1">{selectedTicket.adminResponse}</p>
                  </div>
                )}

                <div className="space-y-3">
                  <textarea
                    placeholder="Your response..."
                    value={adminResponse}
                    onChange={(e) => setAdminResponse(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-4 py-2 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 min-h-[80px]"
                  />
                  <div className="flex gap-2 flex-wrap">
                    <button onClick={() => handleUpdateTicket('resolved', adminResponse)} className="px-4 py-2 bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 transition-colors">
                      Resolve
                    </button>
                    <button onClick={() => handleUpdateTicket('in_progress', adminResponse)} className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors">
                      In Progress
                    </button>
                    <button onClick={() => handleUpdateTicket('closed', adminResponse)} className="px-4 py-2 bg-slate-600 text-white rounded-lg hover:bg-slate-700 transition-colors">
                      Close
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="overflow-x-auto -mx-4 sm:mx-0">
              <div className="px-4 sm:px-0">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 text-left text-slate-500">
                      <th className="py-3 px-4 font-semibold">Subject</th>
                      <th className="py-3 px-4 font-semibold">User</th>
                      <th className="py-3 px-4 font-semibold">Status</th>
                      <th className="py-3 px-4 font-semibold">Priority</th>
                      <th className="py-3 px-4 font-semibold">Created</th>
                      <th className="py-3 px-4 font-semibold"></th>
                    </tr>
                  </thead>
                  <tbody>
                    {tickets.map((ticket) => (
                      <tr key={ticket._id} className="border-b border-slate-100 hover:bg-slate-50 cursor-pointer" onClick={() => handleTicketClick(ticket)}>
                        <td className="py-3 px-4 text-slate-900 font-medium">{ticket.subject}</td>
                        <td className="py-3 px-4 text-slate-600">{ticket.userName}</td>
                        <td className="py-3 px-4">
                          <span className={`inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-medium ${getStatusColor(ticket.status)}`}>
                            {getStatusIcon(ticket.status)}
                            {ticket.status}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-slate-600">{ticket.priority}</td>
                        <td className="py-3 px-4 text-slate-600">{new Date(ticket.createdAt).toLocaleDateString()}</td>
                        <td className="py-3 px-4">
                          <button className="text-emerald-600 hover:text-emerald-700 font-medium text-xs">View</button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {tickets.length === 0 && <div className="text-center py-8 text-slate-500">No tickets found</div>}
              </div>
            </div>
          )}
        </motion.div>
      )}

      {/* Marketplace Section */}
      {activeTab === 'marketplace' && (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="rounded-3xl bg-white/80 backdrop-blur-xl p-6 shadow-xl border border-white/50"
        >
          <div className="mb-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <h2 className="font-bold text-lg sm:text-xl text-slate-900">Marketplace Listings</h2>
            <button
              onClick={() => fetchMarketplaceListings()}
              className="px-4 py-2 bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 transition-colors"
            >
              Refresh
            </button>
          </div>

          <div className="overflow-x-auto -mx-4 sm:mx-0">
            <div className="px-4 sm:px-0">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-left text-slate-500">
                    <th className="py-3 px-4 font-semibold">Title</th>
                    <th className="py-3 px-4 font-semibold">Seller</th>
                    <th className="py-3 px-4 font-semibold">Type</th>
                    <th className="py-3 px-4 font-semibold">Price</th>
                    <th className="py-3 px-4 font-semibold">Location</th>
                    <th className="py-3 px-4 font-semibold">Created</th>
                    <th className="py-3 px-4 font-semibold"></th>
                  </tr>
                </thead>
                <tbody>
                  {marketplaceListings.map((listing, i) => (
                    <tr key={listing._id} className="border-b border-slate-100 hover:bg-slate-50">
                      <td className="py-3 px-4 text-slate-900 font-medium">{listing.title}</td>
                      <td className="py-3 px-4 text-slate-600">{listing.seller?.name || 'N/A'}</td>
                      <td className="py-3 px-4 text-slate-600">{listing.type}</td>
                      <td className="py-3 px-4 text-slate-600">₹{listing.pricePerUnit}/{listing.unit}</td>
                      <td className="py-3 px-4 text-slate-600">{listing.location?.district || 'N/A'}</td>
                      <td className="py-3 px-4 text-slate-600">{new Date(listing.createdAt).toLocaleDateString()}</td>
                      <td className="py-3 px-4">
                        <button onClick={() => handleDeleteListing(listing._id)} className="text-red-600 hover:text-red-700 font-medium text-xs">Delete</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {marketplaceListings.length === 0 && <div className="text-center py-8 text-slate-500">No marketplace listings found</div>}
            </div>
          </div>
        </motion.div>
      )}

      {activeTab === 'training' && (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="rounded-3xl bg-white/80 backdrop-blur-xl p-6 shadow-xl border border-white/50"
        >
          <div className="mb-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <h2 className="font-bold text-lg sm:text-xl text-slate-900">Pending Training Images</h2>
            <div className="flex flex-wrap gap-2">
              <select
                value={trainingFilter}
                onChange={(e) => setTrainingFilter(e.target.value)}
                className="w-full sm:w-auto rounded-2xl border border-slate-300 px-4 py-2.5 text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 transition-all"
              >
                <option value="all">All Status</option>
                <option value="pending_training">Pending Training</option>
                <option value="approved">Approved</option>
                <option value="rejected">Rejected</option>
                <option value="added_to_dataset">Added to Dataset</option>
              </select>
              <button
                onClick={handleExportDataset}
                className="px-4 py-2.5 bg-slate-600 text-white rounded-2xl hover:bg-slate-700 transition-colors flex items-center gap-2"
              >
                <Download size={16} /> Export Dataset
              </button>
              <button
                onClick={handleRetrainML}
                disabled={retraining || !mlStatus?.mlServiceRunning}
                className="px-4 py-2.5 bg-emerald-600 text-white rounded-2xl hover:bg-emerald-700 transition-colors flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <RefreshCw size={16} className={retraining ? 'animate-spin' : ''} /> 
                {retraining ? 'Retraining...' : 'Retrain ML Model'}
              </button>
            </div>
          </div>

          {mlStatus && (
            <div className="mb-4 p-4 rounded-2xl bg-slate-50 border border-slate-200">
              <div className="flex items-center gap-2 mb-2">
                <Database size={18} className="text-slate-600" />
                <span className="font-semibold text-slate-900">ML Service Status</span>
                <span className={`ml-auto px-2 py-1 rounded-full text-xs font-bold ${mlStatus.mlServiceRunning ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-700'}`}>
                  {mlStatus.mlServiceRunning ? 'Running' : 'Stopped'}
                </span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-sm">
                <div className="bg-white p-2 rounded-lg">
                  <span className="text-slate-500">Pending:</span>
                  <span className="ml-2 font-bold text-slate-900">{mlStatus.datasetStats.pending}</span>
                </div>
                <div className="bg-white p-2 rounded-lg">
                  <span className="text-slate-500">Approved:</span>
                  <span className="ml-2 font-bold text-slate-900">{mlStatus.datasetStats.approved}</span>
                </div>
                <div className="bg-white p-2 rounded-lg">
                  <span className="text-slate-500">Rejected:</span>
                  <span className="ml-2 font-bold text-slate-900">{mlStatus.datasetStats.rejected}</span>
                </div>
                <div className="bg-white p-2 rounded-lg">
                  <span className="text-slate-500">Added:</span>
                  <span className="ml-2 font-bold text-slate-900">{mlStatus.datasetStats.added}</span>
                </div>
              </div>
            </div>
          )}

          {showTrainingResults && trainingResults && (
            <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-4 mb-4">
              <div className="flex items-center gap-2 mb-3">
                <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                <span className="font-semibold text-emerald-900">Training Completed Successfully!</span>
              </div>
              <div className="grid grid-cols-2 gap-2 mb-3 text-sm">
                <div className="bg-white p-2 rounded-lg">
                  <span className="text-slate-500">Status:</span>
                  <span className="ml-2 font-bold text-emerald-600">{trainingResults.success ? 'Success' : 'Failed'}</span>
                </div>
                <div className="bg-white p-2 rounded-lg">
                  <span className="text-slate-500">Accuracy:</span>
                  <span className="ml-2 font-bold text-slate-900">{trainingResults.validation?.accuracy ? (trainingResults.validation.accuracy * 100).toFixed(1) + '%' : 'N/A'}</span>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2 mb-3 text-sm">
                <div className="bg-white p-2 rounded-lg">
                  <span className="text-slate-500">Images Processed:</span>
                  <span className="ml-2 font-bold text-slate-900">{trainingResults.imagesProcessed}</span>
                </div>
                <div className="bg-white p-2 rounded-lg">
                  <span className="text-slate-500">Duration:</span>
                  <span className="ml-2 font-bold text-slate-900">{Math.round(trainingResults.trainingDuration)}s</span>
                </div>
              </div>

              {trainingResults.validation && (
                <div className="bg-white p-3 rounded-lg mb-3">
                  <span className="font-semibold text-slate-900 text-sm">Validation Metrics:</span>
                  <div className="grid grid-cols-2 gap-2 mt-2 text-sm">
                    <div>
                      <span className="text-slate-500">Accuracy:</span>
                      <span className="ml-2 font-bold text-emerald-600">{(trainingResults.validation.accuracy * 100).toFixed(1)}%</span>
                    </div>
                    <div>
                      <span className="text-slate-500">Precision:</span>
                      <span className="ml-2 font-bold text-blue-600">{(trainingResults.validation.precision * 100).toFixed(1)}%</span>
                    </div>
                    <div>
                      <span className="text-slate-500">Recall:</span>
                      <span className="ml-2 font-bold text-purple-600">{(trainingResults.validation.recall * 100).toFixed(1)}%</span>
                    </div>
                    <div>
                      <span className="text-slate-500">F1 Score:</span>
                      <span className="ml-2 font-bold text-orange-600">{(trainingResults.validation.f1_score * 100).toFixed(1)}%</span>
                    </div>
                  </div>
                </div>
              )}

              {trainingResults.backupPath && (
                <div className="bg-amber-50 p-2 rounded-lg text-sm">
                  <span className="text-amber-700">Old model backed up to: {trainingResults.backupPath.split('/').pop()}</span>
                </div>
              )}
            </div>
          )}

          {selectedImage ? (
            <div className="space-y-4">
              <button
                onClick={() => setSelectedImage(null)}
                className="text-sm text-slate-600 hover:text-slate-900 mb-4"
              >
                ← Back to images
              </button>
              
              <div className="bg-slate-50 rounded-xl p-4">
                <div className="flex items-start justify-between mb-4">
                  <div>
                    <h3 className="font-bold text-lg text-slate-900">Image Details</h3>
                    <div className="flex items-center gap-2 mt-2">
                      <span className={`px-3 py-1 rounded-full text-xs font-medium ${getStatusColor(selectedImage.status)}`}>
                        {selectedImage.status}
                      </span>
                      <span className="text-xs text-slate-500">
                        {new Date(selectedImage.createdAt).toLocaleString()}
                      </span>
                    </div>
                  </div>
                </div>
                
                <div className="mb-4">
                  <img
                    src={assetUrl(selectedImage.imageUrl)}
                    alt="Training image"
                    className="w-full max-w-md h-auto rounded-lg cursor-pointer"
                    onClick={() => window.open(assetUrl(selectedImage.imageUrl), '_blank')}
                  />
                </div>

                <div className="grid grid-cols-2 gap-4 mb-4 text-sm">
                  <div>
                    <span className="font-medium text-slate-700">User:</span> {selectedImage.user?.name || 'N/A'}
                  </div>
                  <div>
                    <span className="font-medium text-slate-700">Crop:</span> {selectedImage.cropSlug}
                  </div>
                  <div>
                    <span className="font-medium text-slate-700">Diagnosis:</span> {selectedImage.diagnosis}
                  </div>
                  <div>
                    <span className="font-medium text-slate-700">Confidence:</span> {(selectedImage.confidence * 100).toFixed(1)}%
                  </div>
                  <div>
                    <span className="font-medium text-slate-700">Source:</span> {selectedImage.source}
                  </div>
                  <div>
                    <span className="font-medium text-slate-700">Suggested Class:</span> {selectedImage.suggestedClass}
                  </div>
                </div>

                {selectedImage.reviewedBy && (
                  <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 mb-4">
                    <span className="font-medium text-blue-900">Reviewed by:</span> {selectedImage.reviewedBy?.name}
                    {selectedImage.reviewedAt && (
                      <span className="text-blue-800 ml-2">
                        at {new Date(selectedImage.reviewedAt).toLocaleString()}
                      </span>
                    )}
                  </div>
                )}

                <div className="space-y-3">
                  <input
                    type="text"
                    placeholder="Suggested class name"
                    defaultValue={selectedImage.suggestedClass}
                    className="w-full rounded-lg border border-slate-300 px-4 py-2 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                    id="suggestedClassInput"
                  />
                  <textarea
                    placeholder="Review notes..."
                    defaultValue={selectedImage.reviewNotes}
                    className="w-full rounded-lg border border-slate-300 px-4 py-2 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 min-h-[80px]"
                    id="reviewNotesInput"
                  />
                  <div className="flex gap-2 flex-wrap">
                    <button
                      onClick={() => {
                        const suggestedClass = document.getElementById('suggestedClassInput').value;
                        const reviewNotes = document.getElementById('reviewNotesInput').value;
                        handleUpdateImage('approved', suggestedClass, reviewNotes);
                      }}
                      className="px-4 py-2 bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 transition-colors"
                    >
                      Approve
                    </button>
                    <button
                      onClick={() => {
                        const suggestedClass = document.getElementById('suggestedClassInput').value;
                        const reviewNotes = document.getElementById('reviewNotesInput').value;
                        handleUpdateImage('rejected', suggestedClass, reviewNotes);
                      }}
                      className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors"
                    >
                      Reject
                    </button>
                    <button
                      onClick={() => {
                        const suggestedClass = document.getElementById('suggestedClassInput').value;
                        const reviewNotes = document.getElementById('reviewNotesInput').value;
                        handleUpdateImage('added_to_dataset', suggestedClass, reviewNotes);
                      }}
                      className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
                    >
                      Mark as Added to Dataset
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="overflow-x-auto -mx-4 sm:mx-0">
              <div className="px-4 sm:px-0">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 text-left text-slate-500">
                      <th className="py-3 px-4 font-semibold">Image</th>
                      <th className="py-3 px-4 font-semibold">Crop</th>
                      <th className="py-3 px-4 font-semibold">Diagnosis</th>
                      <th className="py-3 px-4 font-semibold">Confidence</th>
                      <th className="py-3 px-4 font-semibold">Status</th>
                      <th className="py-3 px-4 font-semibold">Created</th>
                      <th className="py-3 px-4 font-semibold"></th>
                    </tr>
                  </thead>
                  <tbody>
                    {pendingImages.map((img, i) => (
                      <motion.tr
                        key={img._id}
                        initial={{ opacity: 0, x: -10 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: 0.25 + i * 0.03 }}
                        className="border-b border-slate-100 hover:bg-slate-50 transition-colors cursor-pointer"
                        onClick={() => setSelectedImage(img)}
                      >
                        <td className="py-3 px-4">
                          <img
                            src={assetUrl(img.imageUrl)}
                            alt="Training image"
                            className="h-16 w-16 object-cover rounded-lg cursor-pointer"
                            onClick={(e) => {
                              e.stopPropagation();
                              window.open(assetUrl(img.imageUrl), '_blank');
                            }}
                          />
                        </td>
                        <td className="py-3 px-4 text-slate-600">{img.cropSlug}</td>
                        <td className="py-3 px-4 text-slate-600">{img.diagnosis}</td>
                        <td className="py-3 px-4">
                          <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                            img.confidence >= 0.7 ? 'bg-emerald-100 text-emerald-800' :
                            img.confidence >= 0.5 ? 'bg-amber-100 text-amber-800' :
                            'bg-red-100 text-red-800'
                          }`}>
                            {(img.confidence * 100).toFixed(1)}%
                          </span>
                        </td>
                        <td className="py-3 px-4">
                          <span className={`inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-medium ${getStatusColor(img.status)}`}>
                            {getStatusIcon(img.status)}
                            {img.status}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-slate-600">{new Date(img.createdAt).toLocaleDateString()}</td>
                        <td className="py-3 px-4">
                          <button 
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedImage(img);
                            }}
                            className="text-emerald-600 hover:text-emerald-700 font-medium text-xs"
                          >
                            View
                          </button>
                        </td>
                      </motion.tr>
                    ))}
                  </tbody>
                </table>
                {pendingImages.length === 0 && (
                  <div className="text-center py-8 text-slate-500">No pending training images found</div>
                )}
              </div>
            </div>
          )}
        </motion.div>
      )}

      {/* Disease Reports Section */}
      {activeTab === 'disease-reports' && (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="rounded-3xl bg-white/80 backdrop-blur-xl p-6 shadow-xl border border-white/50"
        >
          <div className="mb-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <h2 className="font-bold text-lg sm:text-xl text-slate-900">Disease Reports Management</h2>
            <div className="flex gap-2 flex-wrap">
              <button
                onClick={() => setCleanupModal(true)}
                className="px-4 py-2 bg-amber-500 text-white rounded-lg hover:bg-amber-600 transition-colors text-sm font-medium"
              >
                <Database className="inline h-4 w-4 mr-1" />
                Auto Cleanup
              </button>
              {selectedDiseaseReports.length > 0 && (
                <button
                  onClick={handleBulkDeleteDiseaseReports}
                  className="px-4 py-2 bg-red-500 text-white rounded-lg hover:bg-red-600 transition-colors text-sm font-medium"
                >
                  <Trash2 className="inline h-4 w-4 mr-1" />
                  Delete Selected ({selectedDiseaseReports.length})
                </button>
              )}
            </div>
          </div>

          {/* Filters */}
          <div className="mb-6 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
            <input
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
              placeholder="Filter by crop"
              value={diseaseReportFilter.cropSlug}
              onChange={(e) => setDiseaseReportFilter({ ...diseaseReportFilter, cropSlug: e.target.value })}
            />
            <input
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
              placeholder="Filter by disease"
              value={diseaseReportFilter.disease}
              onChange={(e) => setDiseaseReportFilter({ ...diseaseReportFilter, disease: e.target.value })}
            />
            <select
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
              value={diseaseReportFilter.hasImage}
              onChange={(e) => setDiseaseReportFilter({ ...diseaseReportFilter, hasImage: e.target.value })}
            >
              <option value="">All Images</option>
              <option value="true">With Images</option>
              <option value="false">Without Images</option>
            </select>
            <input
              type="number"
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
              placeholder="Older than (days)"
              value={diseaseReportFilter.olderThanDays}
              onChange={(e) => setDiseaseReportFilter({ ...diseaseReportFilter, olderThanDays: e.target.value })}
            />
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={diseaseReportFilter.noResponse}
                onChange={(e) => setDiseaseReportFilter({ ...diseaseReportFilter, noResponse: e.target.checked })}
                className="rounded border-slate-300"
              />
              No Response Only
            </label>
          </div>

          {/* Disease Reports Table */}
          <div className="overflow-x-auto -mx-4 sm:mx-0">
            <div className="px-4 sm:px-0">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-200">
                    <th className="text-left py-3 px-2 font-semibold text-slate-900">
                      <input
                        type="checkbox"
                        checked={selectedDiseaseReports.length === diseaseReports.length && diseaseReports.length > 0}
                        onChange={(e) => {
                          if (e.target.checked) {
                            setSelectedDiseaseReports(diseaseReports.map(r => r._id));
                          } else {
                            setSelectedDiseaseReports([]);
                          }
                        }}
                        className="rounded border-slate-300"
                      />
                    </th>
                    <th className="text-left py-3 px-2 font-semibold text-slate-900">Date</th>
                    <th className="text-left py-3 px-2 font-semibold text-slate-900">User</th>
                    <th className="text-left py-3 px-2 font-semibold text-slate-900">Crop</th>
                    <th className="text-left py-3 px-2 font-semibold text-slate-900">Disease</th>
                    <th className="text-left py-3 px-2 font-semibold text-slate-900">Confidence</th>
                    <th className="text-left py-3 px-2 font-semibold text-slate-900">Image</th>
                    <th className="text-left py-3 px-2 font-semibold text-slate-900">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {diseaseReports.map((report) => (
                    <tr key={report._id} className="border-b border-slate-100 hover:bg-slate-50">
                      <td className="py-3 px-2">
                        <input
                          type="checkbox"
                          checked={selectedDiseaseReports.includes(report._id)}
                          onChange={() => toggleDiseaseReportSelection(report._id)}
                          className="rounded border-slate-300"
                        />
                      </td>
                      <td className="py-3 px-2 text-slate-600">
                        {new Date(report.createdAt).toLocaleDateString()}
                      </td>
                      <td className="py-3 px-2 text-slate-600">
                        {report.user?.name || 'N/A'}
                      </td>
                      <td className="py-3 px-2 text-slate-600">
                        {report.cropSlug || 'N/A'}
                      </td>
                      <td className="py-3 px-2 text-slate-600">
                        {report.diagnosis?.disease || 'N/A'}
                      </td>
                      <td className="py-3 px-2">
                        <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                          report.diagnosis?.confidence >= 0.7 ? 'bg-emerald-100 text-emerald-800' :
                          report.diagnosis?.confidence >= 0.5 ? 'bg-amber-100 text-amber-800' :
                          'bg-red-100 text-red-800'
                        }`}>
                          {(report.diagnosis?.confidence * 100).toFixed(1)}%
                        </span>
                      </td>
                      <td className="py-3 px-2">
                        {report.imageUrl ? (
                          <Eye
                            className="h-5 w-5 text-emerald-600 cursor-pointer hover:text-emerald-700"
                            onClick={() => window.open(assetUrl(report.imageUrl), '_blank')}
                          />
                        ) : (
                          <span className="text-slate-400">No image</span>
                        )}
                      </td>
                      <td className="py-3 px-2">
                        <button
                          onClick={() => handleDeleteDiseaseReport(report._id)}
                          className="text-red-600 hover:text-red-700 font-medium text-xs"
                        >
                          Delete
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {diseaseReports.length === 0 && (
                <div className="text-center py-8 text-slate-500">No disease reports found</div>
              )}
            </div>
          </div>
        </motion.div>
      )}

      {/* Cleanup Modal */}
      {cleanupModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white rounded-2xl p-6 max-w-md w-full mx-4">
            <h3 className="font-bold text-lg text-slate-900 mb-4">Auto Cleanup Disease Reports</h3>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Older than (days)</label>
                <input
                  type="number"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2"
                  value={cleanupCriteria.olderThanDays}
                  onChange={(e) => setCleanupCriteria({ ...cleanupCriteria, olderThanDays: Number(e.target.value) })}
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Max confidence threshold</label>
                <input
                  type="number"
                  step="0.1"
                  max="1"
                  min="0"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2"
                  value={cleanupCriteria.lowConfidence}
                  onChange={(e) => setCleanupCriteria({ ...cleanupCriteria, lowConfidence: Number(e.target.value) })}
                />
              </div>
              <div>
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={cleanupCriteria.noImageOnly}
                    onChange={(e) => setCleanupCriteria({ ...cleanupCriteria, noImageOnly: e.target.checked })}
                    className="rounded border-slate-300"
                  />
                  <span className="text-sm text-slate-700">Only reports without images</span>
                </label>
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Max reports to delete</label>
                <input
                  type="number"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2"
                  value={cleanupCriteria.limit}
                  onChange={(e) => setCleanupCriteria({ ...cleanupCriteria, limit: Number(e.target.value) })}
                />
              </div>
            </div>
            <div className="flex gap-3 mt-6">
              <button
                onClick={() => setCleanupModal(false)}
                className="flex-1 px-4 py-2 bg-slate-200 text-slate-800 rounded-lg hover:bg-slate-300 transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleCleanupDiseaseReports}
                className="flex-1 px-4 py-2 bg-red-500 text-white rounded-lg hover:bg-red-600 transition-colors"
              >
                Run Cleanup
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
