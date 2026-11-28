import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { getHackathons } from '../services/api';
import SkeletonCard from '../components/SkeletonCard';
import { useAuth } from '../context/AuthContext';

export default function Hackathons() {
    const { user } = useAuth();
    const userId = user?._id || user?.id;

    const [hackathons, setHackathons] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);

    const [mode, setMode] = useState('All');
    const [domain, setDomain] = useState('');
    const [onlyRegistered, setOnlyRegistered] = useState(false);
    const [search, setSearch] = useState('');
    const [sort, setSort] = useState('Recommended');
    const [page, setPage] = useState(1);
    const PAGE_SIZE = 9;

    const [bookmarkedIds, setBookmarkedIds] = useState(() => {
        try {
            return JSON.parse(localStorage.getItem('hackconnect_bookmarks') || '[]');
        } catch {
            return [];
        }
    });

    const toggleBookmark = (e, id) => {
        e.preventDefault();
        e.stopPropagation();
        setBookmarkedIds(prev => {
            const isBookmarked = prev.includes(id);
            const updated = isBookmarked ? prev.filter(x => x !== id) : [...prev, id];
            try {
                localStorage.setItem('hackconnect_bookmarks', JSON.stringify(updated));
            } catch (err) {}
            if (isBookmarked) {
                toast('Removed from saved hackathons', { icon: '🔖' });
            } else {
                toast.success('Hackathon saved to bookmarks!');
            }
            return updated;
        });
    };

    const fetchHackathons = useCallback(async () => {
        setLoading(true);
        setError(null);
        try {
            const params = new URLSearchParams();
            if (mode && mode !== 'All') params.append('mode', mode.toUpperCase());
            if (domain) params.append('domain', domain);
            const queryStr = params.toString() ? `?${params.toString()}` : '';

            const response = await getHackathons(queryStr);
            setHackathons(response.data || []);
            setLoading(false);
        } catch (err) {
            console.error("Failed to fetch hackathons", err);
            setError("Failed to load hackathons. Please try again later.");
            setLoading(false);
        }
    }, [mode, domain]);

    useEffect(() => {
        fetchHackathons();
    }, [fetchHackathons]);

    // Reset to the first page whenever filter or sort changes
    useEffect(() => {
        setPage(1);
    }, [mode, domain, sort, onlyRegistered, search]);

    // Statistics
    const upcomingCount = hackathons.length;
    const now = Date.now();
    const activeCount = hackathons.filter(h => h.deadline && new Date(h.deadline).getTime() >= now).length;
    const totalHackers = hackathons.reduce((sum, h) => sum + (h.participantCount || 0), 0);

    // Sorting & filtering (client-side) + pagination
    const parsePrize = (p) => parseInt(String(p || '').replace(/[^0-9]/g, ''), 10) || 0;
    const filteredHackathons = hackathons.filter(h => {
        if (onlyRegistered) {
            const hasUser = userId && h.registeredUsers?.some(u => (u?._id || u?.id || u) === userId);
            if (!hasUser) return false;
        }
        if (search.trim()) {
            const q = search.toLowerCase();
            const matchTitle = h.title?.toLowerCase().includes(q);
            const matchDesc = h.description?.toLowerCase().includes(q);
            const matchDomain = h.domain?.toLowerCase().includes(q);
            if (!matchTitle && !matchDesc && !matchDomain) return false;
        }
        return true;
    });

    const sortedHackathons = [...filteredHackathons].sort((a, b) => {
        if (sort === 'Newest') return new Date(b.createdAt || 0) - new Date(a.createdAt || 0);
        if (sort === 'Prize Pool') return parsePrize(b.prizePool) - parsePrize(a.prizePool);
        return 0; // Recommended = backend default order
    });
    const totalPages = Math.max(1, Math.ceil(sortedHackathons.length / PAGE_SIZE));
    const currentPage = Math.min(page, totalPages);
    const pageItems = sortedHackathons.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

    const myRegisteredCount = hackathons.filter(h => userId && h.registeredUsers?.some(u => (u?._id || u?.id || u) === userId)).length;

    const handleResetAll = () => {
        setMode('All');
        setDomain('');
        setOnlyRegistered(false);
        setSearch('');
        setSort('Recommended');
        setPage(1);
    };

    return (
        <div className="bg-slate-50 transition-colors duration-300 dark:bg-transparent flex-1 flex flex-col w-full min-w-0 overflow-x-hidden">
            {/* Main Content */}
            <div className="flex flex-col md:flex-row max-w-[1400px] mx-auto p-4 sm:p-6 md:p-8 lg:p-10 relative z-10 w-full min-w-0 gap-8">
                {/* Sidebar Filters */}
                <aside className="w-full md:w-[250px] shrink-0">
                    <div className="flex justify-between items-center mb-5">
                        <h3 className="text-base font-bold m-0 text-slate-900 drop-shadow-sm dark:text-white">Filters</h3>
                        <button
                            type="button"
                            onClick={handleResetAll}
                            className="text-blue-600 text-xs font-semibold cursor-pointer hover:text-blue-800 transition-colors bg-transparent border-none p-0 dark:text-blue-400 dark:hover:text-blue-300"
                        >
                            Reset All
                        </button>
                    </div>

                    {user && (
                        <div className="mb-6 p-3 bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/40 rounded-2xl">
                            <label className="flex items-center gap-2.5 text-xs font-bold text-emerald-900 dark:text-emerald-300 cursor-pointer">
                                <input 
                                    type="checkbox" 
                                    checked={onlyRegistered} 
                                    onChange={(e) => setOnlyRegistered(e.target.checked)} 
                                    className="accent-emerald-600 w-4 h-4 cursor-pointer" 
                                />
                                Registered Only ({myRegisteredCount})
                            </label>
                        </div>
                    )}

                    <div className="mb-8">
                        <h4 className="text-xs text-slate-500 uppercase tracking-widest mb-4 font-bold">Mode</h4>
                        {['All', 'Online', 'Offline', 'Hybrid'].map((m) => (
                            <label key={m} className="flex items-center gap-2.5 mb-2.5 text-sm text-slate-700 hover:text-blue-600 cursor-pointer transition-colors dark:text-slate-300 dark:hover:text-white">
                                <input 
                                    type="radio" 
                                    name="mode" 
                                    checked={mode === m} 
                                    onChange={() => setMode(m)} 
                                    className="accent-blue-600 w-4 h-4 cursor-pointer dark:accent-blue-500" 
                                /> 
                                {m}
                            </label>
                        ))}
                    </div>

                    <div className="mb-8">
                        <h4 className="text-xs text-slate-500 uppercase tracking-widest mb-4 font-bold">Domain</h4>
                        {['AI/ML', 'Blockchain', 'Sustainability', 'Finance/Crypto', 'Healthcare/MedTech', 'Education', 'Cybersecurity', 'Gaming/AR/VR'].map((d) => (
                            <label key={d} className="flex items-center gap-2.5 mb-2.5 text-sm text-slate-700 hover:text-blue-600 cursor-pointer transition-colors dark:text-slate-300 dark:hover:text-white">
                                <input 
                                    type="radio" 
                                    name="domain" 
                                    checked={domain === d} 
                                    onChange={() => setDomain(domain === d ? '' : d)} 
                                    className="accent-blue-600 w-4 h-4 cursor-pointer dark:accent-blue-500" 
                                /> 
                                {d}
                            </label>
                        ))}
                    </div>

                    <div className="bg-blue-50 p-5 rounded-xl border border-blue-200 mt-10 shadow-sm dark:bg-blue-900/20 dark:border-blue-500/20 dark:shadow-[0_4px_15px_rgba(59,130,246,0.1)]">
                        <div className="text-blue-700 font-bold text-sm mb-2 drop-shadow-sm dark:text-blue-400">📢 Pro Tip</div>
                        <p className="text-blue-800 text-xs m-0 leading-relaxed dark:text-blue-200">Hackathons with beginner-friendly tracks often provide mentors and workshop series.</p>
                    </div>
                </aside>

                {/* Hackathons Grid Area */}
                <main className="flex-1 min-w-0">
                    <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center mb-8 gap-4">
                        <div>
                            <h1 className="text-3xl font-extrabold m-0 mb-2 text-slate-900 drop-shadow-sm dark:text-white dark:drop-shadow-md">Upcoming Hackathons</h1>
                            <p className="text-slate-600 m-0 text-sm dark:text-slate-400">Discover, compete, and win prizes in global challenges.</p>
                        </div>
                        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 w-full lg:w-auto">
                            {/* Search Input */}
                            <div className="relative flex-1 sm:w-64">
                                <span className="absolute inset-y-0 left-0 flex items-center pl-3.5 pointer-events-none text-slate-400">
                                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"></path>
                                    </svg>
                                </span>
                                <input
                                    type="text"
                                    placeholder="Search hackathons..."
                                    value={search}
                                    onChange={(e) => setSearch(e.target.value)}
                                    className="w-full pl-9 pr-8 py-2 rounded-full border border-gray-200 bg-white text-slate-800 text-sm outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 shadow-sm dark:border-white/20 dark:bg-white/5 dark:text-slate-200 dark:focus:ring-blue-500/50 dark:placeholder-slate-500 transition"
                                />
                                {search && (
                                    <button
                                        type="button"
                                        onClick={() => setSearch('')}
                                        className="absolute inset-y-0 right-0 flex items-center pr-3 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                                        aria-label="Clear search"
                                    >
                                        <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" /></svg>
                                    </button>
                                )}
                            </div>

                            {/* Sort Selector */}
                            <select 
                                value={sort} 
                                onChange={e => setSort(e.target.value)} 
                                className="px-4 py-2 rounded-full border border-gray-200 bg-white text-slate-700 text-sm outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 shadow-sm appearance-none cursor-pointer dark:border-white/20 dark:bg-white/5 dark:text-slate-300 dark:focus:ring-blue-500/50 dark:shadow-[0_4px_15px_rgba(0,0,0,0.1)] dark:backdrop-blur-md"
                            >
                                <option className="bg-white text-slate-900 dark:bg-slate-800 dark:text-white" value="Recommended">Recommended</option>
                                <option className="bg-white text-slate-900 dark:bg-slate-800 dark:text-white" value="Newest">Newest</option>
                                <option className="bg-white text-slate-900 dark:bg-slate-800 dark:text-white" value="Prize Pool">Prize Pool</option>
                            </select>
                        </div>
                    </div>

                    {/* Stats Bar */}
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-8">
                        <div className="bg-white px-5 py-4 rounded-xl flex items-center gap-4 border border-gray-100 shadow-sm group hover:border-gray-300 transition-colors dark:bg-white/5 dark:backdrop-blur-md dark:border-white/10 dark:shadow-[0_8px_30px_rgba(0,0,0,0.1)] dark:hover:border-white/20 min-w-0">
                            <div className="w-10 h-10 bg-emerald-50 rounded-lg flex justify-center items-center text-xl border border-emerald-100 shadow-sm shrink-0 dark:bg-emerald-500/20 dark:border-emerald-500/30 dark:shadow-[0_0_10px_rgba(16,185,129,0.2)]">📅</div>
                            <div className="min-w-0">
                                <div className="text-xs text-slate-500 uppercase tracking-widest font-bold dark:text-slate-400 truncate">Active Now</div>
                                <div className="text-xl font-bold text-slate-900 group-hover:text-emerald-600 transition-colors dark:text-white dark:group-hover:text-emerald-400 truncate">
                                    {loading ? '...' : `${activeCount} Events`}
                                </div>
                            </div>
                        </div>
                        <div className="bg-white px-5 py-4 rounded-xl flex items-center gap-4 border border-gray-100 shadow-sm group hover:border-gray-300 transition-colors dark:bg-white/5 dark:backdrop-blur-md dark:border-white/10 dark:shadow-[0_8px_30px_rgba(0,0,0,0.1)] dark:hover:border-white/20 min-w-0">
                            <div className="w-10 h-10 bg-purple-50 rounded-lg flex justify-center items-center text-xl border border-purple-100 shadow-sm shrink-0 dark:bg-purple-500/20 dark:border-purple-500/30 dark:shadow-[0_0_10px_rgba(168,85,247,0.2)]">🚀</div>
                            <div className="min-w-0">
                                <div className="text-xs text-slate-500 uppercase tracking-widest font-bold dark:text-slate-400 truncate">Upcoming</div>
                                <div className="text-xl font-bold text-slate-900 group-hover:text-purple-600 transition-colors dark:text-white dark:group-hover:text-purple-400 truncate">
                                    {loading ? '...' : `${upcomingCount} Events`}
                                </div>
                            </div>
                        </div>
                        <div className="bg-white px-5 py-4 rounded-xl flex items-center gap-4 border border-gray-100 shadow-sm group hover:border-gray-300 transition-colors dark:bg-white/5 dark:backdrop-blur-md dark:border-white/10 dark:shadow-[0_8px_30px_rgba(0,0,0,0.1)] dark:hover:border-white/20 min-w-0">
                            <div className="w-10 h-10 bg-orange-50 rounded-lg flex justify-center items-center text-xl border border-orange-100 shadow-sm shrink-0 dark:bg-orange-500/20 dark:border-orange-500/30 dark:shadow-[0_0_10px_rgba(249,115,22,0.2)]">👥</div>
                            <div className="min-w-0">
                                <div className="text-xs text-slate-500 uppercase tracking-widest font-bold dark:text-slate-400 truncate">Hackers</div>
                                <div className="text-xl font-bold text-slate-900 group-hover:text-orange-600 transition-colors dark:text-white dark:group-hover:text-orange-400 truncate">
                                    {loading ? '...' : (totalHackers > 0 ? `${totalHackers.toLocaleString()} Active` : '—')}
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Cards Grid */}
                    {loading ? (
                        <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-6">
                            {[...Array(6)].map((_, i) => (
                                <SkeletonCard key={i} type="hackathon" />
                            ))}
                        </div>
                    ) : error ? (
                        <div className="text-center py-16 bg-white dark:bg-white/5 rounded-3xl border border-red-200 dark:border-red-500/20 p-8 max-w-lg mx-auto">
                            <div className="text-4xl mb-3">⚠️</div>
                            <h3 className="text-lg font-bold text-slate-900 dark:text-white mb-2">Unable to Load Hackathons</h3>
                            <p className="text-sm text-slate-500 dark:text-slate-400 mb-6">{error}</p>
                            <button
                                type="button"
                                onClick={fetchHackathons}
                                className="px-6 py-2.5 bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold rounded-full transition shadow-sm cursor-pointer"
                            >
                                Try Again
                            </button>
                        </div>
                    ) : pageItems.length === 0 ? (
                        <div className="text-center py-16 bg-white dark:bg-white/5 rounded-3xl border border-gray-100 dark:border-white/10 p-10 max-w-lg mx-auto">
                            <div className="text-5xl mb-4">🏆</div>
                            <h3 className="text-lg font-bold text-slate-900 dark:text-white mb-1">No Hackathons Found</h3>
                            <p className="text-sm text-slate-500 dark:text-slate-400 mb-6">
                                We couldn't find any hackathons matching your current filters.
                            </p>
                            <button
                                type="button"
                                onClick={handleResetAll}
                                className="px-6 py-2.5 bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold rounded-full transition shadow-sm cursor-pointer"
                            >
                                Reset Filters
                            </button>
                        </div>
                    ) : (
                        <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-6">
                            {pageItems.map((hackathon) => {
                                const isRegistered = Boolean(
                                    userId && hackathon.registeredUsers?.some(
                                        u => (u?._id || u?.id || u) === userId
                                    )
                                );
                                const isBookmarked = bookmarkedIds.includes(hackathon._id);

                                return (
                                    <Link 
                                        to={`/hackathon/${hackathon._id}`} 
                                        key={hackathon._id} 
                                        className="bg-white rounded-2xl overflow-hidden border border-gray-200 transition-all duration-300 cursor-pointer block hover:shadow-md hover:border-blue-300 hover:-translate-y-1 group shadow-sm dark:bg-white/5 dark:backdrop-blur-md dark:border-white/10 dark:hover:shadow-[0_0_20px_rgba(59,130,246,0.15)] dark:hover:border-white/20 no-underline"
                                    >
                                        <div className="h-[160px] bg-slate-200 relative dark:bg-slate-800 overflow-hidden">
                                            <img 
                                                src={hackathon.image || '/assets/hackathons/default-hackathon.jpg'} 
                                                onError={(e) => {
                                                    e.currentTarget.onerror = null;
                                                    e.currentTarget.src = '/assets/hackathons/default-hackathon.jpg';
                                                }}
                                                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500 opacity-90 dark:opacity-80" 
                                                alt={hackathon.title || 'Hackathon Cover'} 
                                            />
                                            
                                            {/* Registered Pill Badge on Image */}
                                            {isRegistered && (
                                                <div className="absolute top-4 left-4 bg-emerald-600 text-white text-[10px] font-black px-3 py-1 rounded-full shadow-lg flex items-center gap-1.5 backdrop-blur-md z-10">
                                                    <span className="w-1.5 h-1.5 rounded-full bg-white animate-ping"></span>
                                                    ✓ REGISTERED
                                                </div>
                                            )}

                                            {/* Bookmark Button */}
                                            <button 
                                                type="button"
                                                onClick={(e) => toggleBookmark(e, hackathon._id)}
                                                className={`absolute top-4 right-4 w-8 h-8 flex items-center justify-center rounded-full backdrop-blur-md transition hover:scale-110 shadow-sm z-10 cursor-pointer ${
                                                    isBookmarked 
                                                        ? 'bg-blue-600 text-white shadow-blue-500/50' 
                                                        : 'bg-white/90 text-slate-700 border border-white hover:bg-white dark:bg-black/40 dark:text-white dark:border-white/20 dark:hover:bg-white/20'
                                                }`}
                                                title={isBookmarked ? "Remove bookmark" : "Save hackathon"}
                                                aria-label="Bookmark hackathon"
                                            >
                                                <svg className="w-4 h-4" fill={isBookmarked ? "currentColor" : "none"} stroke="currentColor" viewBox="0 0 24 24">
                                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 5a2 2 0 012-2h10a2 2 0 012 2v16l-7-3.5L5 21V5z" />
                                                </svg>
                                            </button>
                                        </div>

                                        <div className="p-5 flex flex-col h-[calc(100%-160px)]">
                                            <div className="flex gap-2 mb-4 flex-wrap items-center">
                                                {isRegistered && (
                                                    <span className="bg-emerald-600 text-white text-[10px] font-extrabold px-2.5 py-0.5 rounded-[4px] tracking-[0.5px] shadow-sm">
                                                        ✓ REGISTERED
                                                    </span>
                                                )}
                                                <span className={`text-[10px] font-bold px-2 py-1 rounded-[4px] tracking-[0.5px] border shadow-sm dark:shadow-[0_0_5px_rgba(0,0,0,0.1)] ${
                                                    hackathon.mode?.toUpperCase() === 'ONLINE' 
                                                        ? 'bg-fuchsia-50 text-fuchsia-600 border-fuchsia-200 dark:bg-fuchsia-500/20 dark:text-fuchsia-300 dark:border-fuchsia-500/30' 
                                                        : (hackathon.mode?.toUpperCase() === 'HYBRID' 
                                                            ? 'bg-blue-50 text-blue-600 border-blue-200 dark:bg-blue-500/20 dark:text-blue-300 dark:border-blue-500/30' 
                                                            : 'bg-orange-50 text-orange-600 border-orange-200 dark:bg-orange-500/20 dark:text-orange-300 dark:border-orange-500/30')
                                                }`}>
                                                    {hackathon.mode?.toUpperCase() === 'ONLINE' ? '🌐 ONLINE' : hackathon.mode?.toUpperCase() === 'HYBRID' ? '🏙️ HYBRID' : '🏢 OFFLINE'}
                                                </span>
                                                <span className="bg-emerald-50 text-emerald-600 border border-emerald-200 text-[10px] font-bold px-2 py-1 rounded-[4px] tracking-[0.5px] shadow-sm dark:bg-emerald-500/20 dark:text-emerald-300 dark:border-emerald-500/30 dark:shadow-[0_0_5px_rgba(0,0,0,0.1)]">
                                                    👥 Team Size: {hackathon.teamSize || 4}
                                                </span>
                                                <span className="bg-indigo-50 text-indigo-600 border border-indigo-200 text-[10px] font-bold px-2 py-1 rounded-[4px] tracking-[0.5px] shadow-sm dark:bg-indigo-500/20 dark:text-indigo-300 dark:border-indigo-500/30 dark:shadow-[0_0_5px_rgba(0,0,0,0.1)]">
                                                    📌 {hackathon.domain || 'Tech'}
                                                </span>
                                            </div>

                                            <h3 className="text-[18px] font-bold m-0 mb-2.5 text-slate-900 group-hover:text-blue-600 transition-colors drop-shadow-sm dark:text-white dark:group-hover:text-blue-400">
                                                {hackathon.title}
                                            </h3>
                                            <p className="text-slate-600 text-[14px] leading-relaxed m-0 mb-5 h-[42px] overflow-hidden line-clamp-2 dark:text-slate-400">
                                                {hackathon.description}
                                            </p>

                                            <div className="flex justify-between items-end mb-5 border-t border-gray-100 pt-4 mt-auto dark:border-white/10">
                                                <div className="flex items-center gap-1.5">
                                                    <div className="flex -space-x-2">
                                                        <div className="w-6 h-6 bg-slate-200 rounded-full border-2 border-white shadow-sm overflow-hidden dark:bg-slate-700 dark:border-slate-800">
                                                            <img 
                                                                src={`https://i.pravatar.cc/150?u=${hackathon._id}a`} 
                                                                alt="u1" 
                                                                onError={(e) => { e.currentTarget.style.display = 'none'; }} 
                                                                className="w-full h-full object-cover" 
                                                            />
                                                        </div>
                                                        <div className="w-6 h-6 bg-slate-200 rounded-full border-2 border-white shadow-sm overflow-hidden dark:bg-slate-600 dark:border-slate-800">
                                                            <img 
                                                                src={`https://i.pravatar.cc/150?u=${hackathon._id}b`} 
                                                                alt="u2" 
                                                                onError={(e) => { e.currentTarget.style.display = 'none'; }} 
                                                                className="w-full h-full object-cover" 
                                                            />
                                                        </div>
                                                    </div>
                                                    {hackathon.participantCount > 0 && (
                                                        <span className="text-slate-500 text-[12px] font-medium ml-1 dark:text-slate-400">
                                                            +{hackathon.participantCount}
                                                        </span>
                                                    )}
                                                </div>
                                                <div className="text-right">
                                                    <div className="text-[10px] text-slate-500 uppercase font-bold">DEADLINE</div>
                                                    <div className="text-[14px] font-bold text-red-600 drop-shadow-sm dark:text-red-400 dark:drop-shadow-[0_0_5px_rgba(248,113,113,0.5)]">
                                                        {hackathon.deadline ? new Date(hackathon.deadline).toLocaleDateString() : 'Rolling'}
                                                    </div>
                                                </div>
                                            </div>

                                            <span className={`block w-full py-2.5 border font-bold text-sm rounded-xl text-center transition-all duration-300 shadow-sm ${
                                                isRegistered 
                                                    ? 'bg-emerald-50 border-emerald-300 text-emerald-700 dark:bg-emerald-950/40 dark:border-emerald-700 dark:text-emerald-300' 
                                                    : 'bg-slate-50 border-gray-200 text-slate-700 group-hover:bg-blue-600 group-hover:text-white group-hover:border-transparent dark:bg-white/10 dark:border-white/20 dark:text-white dark:shadow-[0_4px_10px_rgba(0,0,0,0.1)] dark:group-hover:shadow-[0_0_15px_rgba(59,130,246,0.6)]'
                                            }`}>
                                                {isRegistered ? '✓ Registered • View Details' : 'View Details & Register'}
                                            </span>
                                        </div>
                                    </Link>
                                );
                            })}
                        </div>
                    )}

                    {/* Pagination */}
                    {totalPages > 1 && (
                        <div className="flex justify-center mt-10 gap-2.5">
                            <button
                                type="button"
                                onClick={() => setPage(p => Math.max(1, p - 1))}
                                disabled={currentPage === 1}
                                className="w-9 h-9 rounded-full border border-gray-200 bg-white text-slate-600 hover:bg-gray-50 hover:text-slate-900 transition-colors flex items-center justify-center cursor-pointer shadow-sm disabled:opacity-40 disabled:cursor-not-allowed dark:border-white/20 dark:bg-white/5 dark:text-slate-400 dark:hover:bg-white/10 dark:hover:text-white"
                                aria-label="Previous Page"
                            >
                                &lt;
                            </button>
                            {Array.from({ length: totalPages }, (_, idx) => idx + 1).map(p => (
                                <button
                                    key={p}
                                    type="button"
                                    onClick={() => setPage(p)}
                                    className={p === currentPage
                                        ? "w-9 h-9 rounded-full border-none bg-blue-600 text-white font-bold cursor-pointer shadow-sm hover:shadow-md hover:-translate-y-0.5 transition-transform dark:shadow-[0_4px_10px_rgba(59,130,246,0.4)] dark:hover:shadow-[0_0_15px_rgba(59,130,246,0.6)]"
                                        : "w-9 h-9 rounded-full border border-gray-200 bg-white text-slate-600 hover:bg-gray-50 hover:text-slate-900 transition-colors flex items-center justify-center cursor-pointer shadow-sm dark:border-white/20 dark:bg-white/5 dark:text-slate-400 dark:hover:bg-white/10 dark:hover:text-white"}
                                >
                                    {p}
                                </button>
                            ))}
                            <button
                                type="button"
                                onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                                disabled={currentPage === totalPages}
                                className="w-9 h-9 rounded-full border border-gray-200 bg-white text-slate-600 hover:bg-gray-50 hover:text-slate-900 transition-colors flex items-center justify-center cursor-pointer shadow-sm disabled:opacity-40 disabled:cursor-not-allowed dark:border-white/20 dark:bg-white/5 dark:text-slate-400 dark:hover:bg-white/10 dark:hover:text-white"
                                aria-label="Next Page"
                            >
                                &gt;
                            </button>
                        </div>
                    )}
                </main>
            </div>

            <footer className="bg-white border-t border-gray-200 py-10 text-center relative z-10 transition-colors duration-300 dark:bg-black/20 dark:backdrop-blur-lg dark:border-white/10">
                <div className="flex justify-center gap-[30px] text-slate-500 text-[14px] mb-[20px] dark:text-slate-400">
                    <span className="hover:text-blue-600 transition-colors cursor-pointer dark:hover:text-white">About</span>
                    <span className="hover:text-blue-600 transition-colors cursor-pointer dark:hover:text-white">Contact</span>
                    <span className="hover:text-blue-600 transition-colors cursor-pointer dark:hover:text-white">Privacy Policy</span>
                    <span className="hover:text-blue-600 transition-colors cursor-pointer dark:hover:text-white">Terms of Service</span>
                </div>
                <div className="text-slate-500 text-[12px]">
                    © 2026 HackConnect. All rights reserved.
                </div>
            </footer>
        </div>
    );
}
