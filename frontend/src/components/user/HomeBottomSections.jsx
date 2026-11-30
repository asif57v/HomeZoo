import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
    Star, 
    BadgeCheck, 
    ChevronRight, 
    MapPin, 
    Search, 
    Calendar, 
    ArrowRight, 
    Download, 
    Smartphone, 
    QrCode, 
    Sparkles, 
    Building2, 
    User, 
    TrendingUp,
    CheckCircle2,
    Quote,
    Phone,
    X,
    Clock,
    Share2,
    Check
} from 'lucide-react';
import axios from 'axios';
import { useNavigate } from 'react-router-dom';
import { propertyService } from '../../services/apiService';
import { API_BASE_URL } from '../../config/apiConfig';

// Partner card themes — kept identical to the mobile app (mobile-user/src/components/home/HomeBottomSections.jsx)
const APP_CARD_THEMES = {
    diamond: { bg: ['#1C2F8F', '#060B2D', '#03051A'], border: '#7B3FFB', badge: ['#1C2F8F', '#7B3FFB', '#E94CFF'], text: '#fff', sub: '#C4B5FD', accent: '#39D5FF', quote: 'rgba(11,19,66,0.7)', dark: true },
    gold: { bg: ['#EAB031', '#FCE38A', '#D59821'], border: '#FEEAA7', badge: ['#FFF0B3', '#FCE38A', '#FCE38A'], text: '#523600', sub: '#7A5200', accent: '#8F6100', quote: 'rgba(255,240,179,0.6)', dark: false },
    platinum: { bg: ['#F8FAFC', '#EEF2FF', '#FAF5FF'], border: '#C7D2FE', badge: ['#E0E7FF', '#E0E7FF', '#E0E7FF'], text: '#1e1b4b', sub: '#4f46e5', accent: '#6366f1', quote: 'rgba(255,255,255,0.9)', dark: false },
    silver: { bg: ['#021035', '#041A52', '#010927'], border: '#3b82f6', badge: ['#0B256B', '#0B256B', '#0B256B'], text: '#fff', sub: '#93c5fd', accent: '#1B55E2', quote: 'rgba(6,24,71,0.9)', dark: true },
};
const appCardTheme = (tier, name) => {
    const t = (tier || name || '').toLowerCase();
    if (t.includes('diamond')) return { ...APP_CARD_THEMES.diamond, label: name ? `\💎 ${name}` : '\💎 ELITE DIAMOND PACK' };
    if (t.includes('gold')) return { ...APP_CARD_THEMES.gold, label: name || 'ELITE GOLD PACK' };
    if (t.includes('platinum')) return { ...APP_CARD_THEMES.platinum, label: name || 'PLATINUM PACK' };
    return { ...APP_CARD_THEMES.silver, label: name || 'STARTER SILVER PACK' };
};


// beforeApp: optional node rendered just above the "Download our app" banner
const HomeBottomSections = ({ beforeApp = null }) => {
    const navigate = useNavigate();
    // 1. Partners State (using existing recommended sellers service to maintain backend integration)
    const [partners, setPartners] = useState([]);
    const [loadingPartners, setLoadingPartners] = useState(true);

    // 2. Dynamic News Articles State
    const [newsArticles, setNewsArticles] = useState([]);
    const [loadingNews, setLoadingNews] = useState(true);
    const [selectedNews, setSelectedNews] = useState(null);
    const [copiedNews, setCopiedNews] = useState(false);

    // 4. Cities Filter State
    const [citySearch, setCitySearch] = useState('');

    // Admin editable text/settings for the Top Rated Partners section
    const [partnersSection, setPartnersSection] = useState(null);

    useEffect(() => {
        const fetchSection = async () => {
            try {
                const { data } = await axios.get(`${API_BASE_URL}/info/platform/top-rated-section`, { timeout: 15000 });
                setPartnersSection(data);
            } catch (err) {
                console.error('Failed to fetch partners section settings:', err);
            }
        };
        fetchSection();
    }, []);

    useEffect(() => {
        const fetchPartners = async () => {
            try {
                const data = await propertyService.getRecommendedSellers();
                setPartners(data || []);
            } catch (err) {
                console.error("Failed to fetch partners:", err);
            } finally {
                setLoadingPartners(false);
            }
        };

        const fetchNews = async () => {
            try {
                const res = await propertyService.getNewsArticles({ limit: 6 });
                if (res && res.articles && res.articles.length > 0) {
                    setNewsArticles(res.articles);
                } else {
                    setNewsArticles(DEFAULT_NEWS_ARTICLES);
                }
            } catch (err) {
                console.error("Failed to fetch news articles:", err);
                setNewsArticles(DEFAULT_NEWS_ARTICLES);
            } finally {
                setLoadingNews(false);
            }
        };

        fetchPartners();
        fetchNews();
    }, []);

    // Only partners added by the admin (Top Rated Partners) are shown
    const displayPartners = partners.slice(0, partnersSection?.maxPartners || 6);
    const showPartnersSection = displayPartners.length > 0 && partnersSection?.enabled !== false;

    // Fallback/Default News & Updates Data if backend is unreachable
    const DEFAULT_NEWS_ARTICLES = [
        {
            _id: 'default-1',
            title: "Why Residential Plots Are Overperforming Urban Apartments in 2026",
            description: "An in-depth market analysis revealing how smart infrastructure improvements and express highway corridors are fueling record returns in land investment.",
            content: "Across India's rapidly expanding commercial corridors, residential plot investments are delivering unprecedented annual yields. Rapid infrastructure projects, high-speed metro lines, and green corridor masterplans have shifted investor interest from high-density multi-story apartments to independent plots. Investors value the long-term capital appreciation, complete freehold ownership, and freedom of customized architectural construction.",
            publishedAt: "2026-07-24T00:00:00.000Z",
            category: "Market Insights",
            image: "https://images.unsplash.com/photo-1500382017468-9049fed747ef?w=700&q=80",
            readTime: "5 min read"
        },
        {
            _id: 'default-2',
            title: "Essential Legal Checklist Before Investing in Agricultural & Residential Land",
            description: "Learn the crucial title verification steps, RERA compliance check procedures, and zoning laws to ensure your property purchase is 100% secure.",
            content: "Purchasing plot land requires careful due diligence. Key verification steps include examining 30-year Encumbrance Certificates (EC), verifying 7/12 land records and mutation entries, checking RERA registration numbers, ensuring town and country planning (TNCP/BDA/PMDA) approvals, and ensuring there are no pending litigation or conversion hurdles.",
            publishedAt: "2026-07-20T00:00:00.000Z",
            category: "Legal Guide",
            image: "https://images.unsplash.com/photo-1564013799919-ab600027ffc6?w=700&q=80",
            readTime: "7 min read"
        },
        {
            _id: 'default-3',
            title: "The Rise of Eco-Friendly Gated Plot Communities Across India's IT Hubs",
            description: "Modern homeowners are shifting towards customizable villa plots within solar-powered, green luxury townships offering resort-like amenities.",
            content: "Post-pandemic buyer psychology has driven strong demand for sustainable, self-sufficient communities. Leading developers are integrating rainwater harvesting, solar microgrids, organic farming clusters, and private clubhouses into gated layout townships outside bustling urban centers.",
            publishedAt: "2026-07-15T00:00:00.000Z",
            category: "Lifestyle & Design",
            image: "https://images.unsplash.com/photo-1600585154340-be6161a56a0c?w=700&q=80",
            readTime: "4 min read"
        }
    ];

    const formatNewsDate = (dateVal) => {
        if (!dateVal) return 'Recent';
        try {
            return new Date(dateVal).toLocaleDateString('en-US', {
                month: 'short',
                day: 'numeric',
                year: 'numeric'
            });
        } catch (e) {
            return 'Recent';
        }
    };

    const handleShareNews = (article) => {
        if (navigator.share) {
            navigator.share({
                title: article.title,
                text: article.description,
                url: window.location.href
            }).catch(() => {});
        } else {
            navigator.clipboard.writeText(window.location.href);
            setCopiedNews(true);
            setTimeout(() => setCopiedNews(false), 2000);
        }
    };

    return (
        <div className="w-full text-slate-800 antialiased space-y-10 sm:space-y-16 md:space-y-32 mt-4 mb-8 sm:my-16 md:my-28">
            
            {/* =========================================================
                SECTION 1: ⭐ TOP RATED HOMEZO PARTNERS
            ========================================================= */}
            {showPartnersSection && (
            <section className="w-full">
                <div className="flex flex-col sm:flex-row items-start sm:items-end justify-between gap-3 mb-4 sm:mb-10 md:mb-14">
                    <div>
                        {partnersSection?.badgeText && (
                        <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-amber-50 text-amber-700 text-xs font-extrabold tracking-wide uppercase mb-3 border border-amber-200/60 shadow-xs">
                            <Star className="w-3.5 h-3.5 fill-amber-500 text-amber-500" />
                            {partnersSection.badgeText}
                        </div>
                        )}
                        <h2 className="text-xl sm:text-3xl md:text-4xl font-extrabold text-slate-900 tracking-tight">
                            {(partnersSection?.title || 'Top Rated Hoomzo Partners').replace(/HomeZo/gi, 'Hoomzo')}
                        </h2>
                        {partnersSection?.subtitle && (
                        <p className="text-xs sm:text-base text-slate-500 font-medium mt-1.5 max-w-2xl leading-relaxed">
                            {partnersSection.subtitle.replace(/HomeZo/gi, 'Hoomzo')}
                        </p>
                        )}
                    </div>
                    {(partnersSection ? partnersSection.buttonText : 'View All Partners') && (
                    <button 
                        onClick={() => window.location.href = '#/partners'} 
                        className="inline-flex items-center gap-1.5 px-4 py-2 sm:px-6 sm:py-3.5 rounded-xl sm:rounded-2xl bg-slate-900 text-white font-bold text-xs sm:text-base hover:bg-blue-600 active:scale-[0.98] transition-all shadow-md hover:shadow-xl shrink-0 group"
                    >
                        <span>{partnersSection ? partnersSection.buttonText : 'View All Partners'}</span>
                        <ChevronRight className="w-4 h-4 text-slate-300 group-hover:translate-x-1 transition-transform" />
                    </button>
                    )}
                </div>

                <div className="flex overflow-x-auto md:grid md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5 lg:gap-6 pb-4 md:pb-0 snap-x snap-mandatory [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                    {displayPartners.map((partner, idx) => {
                        // Same look as the mobile app's partner cards (APP_CARD_THEMES above)
                        const th = appCardTheme(partner.plan?.tier, partner.plan?.name);
                        const grad = (c, dir = '135deg') => `linear-gradient(${dir}, ${c.join(', ')})`;
                        return (
                            <motion.div
                                key={partner._id || idx}
                                whileHover={{ y: -4 }}
                                transition={{ duration: 0.2, ease: "easeOut" }}
                                onClick={() => partner._id && navigate(`/partners/${partner._id}`)}
                                style={{ background: grad(th.bg), borderColor: th.border }}
                                className="relative w-[76vw] max-w-[340px] md:w-auto md:max-w-none shrink-0 md:shrink snap-start rounded-[20px] p-3 md:p-4 border-2 flex flex-col gap-2 md:gap-3 cursor-pointer shadow-md hover:shadow-xl transition-shadow duration-300"
                            >
                                <div className="flex items-center gap-2 md:gap-3">
                                    <div
                                        className="w-12 h-12 md:w-14 md:h-14 rounded-full overflow-hidden border-2 bg-white flex items-center justify-center shrink-0"
                                        style={{ borderColor: th.accent }}
                                    >
                                        {partner.profileImage ? (
                                            <img src={partner.profileImage} alt={partner.name} className="w-full h-full object-cover" />
                                        ) : (
                                            <User size={22} className="text-slate-400" />
                                        )}
                                    </div>
                                    <div className="flex-1 min-w-0">
                                        <div className="flex items-center gap-1.5">
                                            <span className="font-extrabold text-[13px] md:text-base truncate" style={{ color: th.text }}>{partner.name}</span>
                                            <BadgeCheck className="w-[15px] h-[15px] md:w-[18px] md:h-[18px] shrink-0" style={{ color: th.accent }} />
                                        </div>
                                        <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                                            <span
                                                className="px-1.5 py-0.5 rounded text-[7.5px] md:text-[9px] font-extrabold whitespace-nowrap"
                                                style={{ background: grad(th.badge, '90deg'), color: th.dark ? '#fff' : th.sub }}
                                            >
                                                {th.label}
                                            </span>
                                            {(partner.address?.city || partner.address?.locality) && (
                                                <span className="flex items-center gap-0.5 text-[9px] md:text-[11px] font-semibold min-w-0" style={{ color: th.sub }}>
                                                    <MapPin className="w-2.5 h-2.5 md:w-3 md:h-3 shrink-0" style={{ color: th.accent }} />
                                                    <span className="truncate">{partner.address.locality || partner.address.city}</span>
                                                </span>
                                            )}
                                        </div>
                                    </div>
                                    {Number(partner.rating) > 0 && (
                                        <div className="flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-white/90 shrink-0">
                                            <Star className="w-2.5 h-2.5 fill-amber-400 text-amber-400" />
                                            <span className="text-[9px] md:text-[10px] font-black text-amber-700">{Number(partner.rating).toFixed(1)}</span>
                                        </div>
                                    )}
                                </div>

                                {partner.tagline && (
                                    <div className="flex gap-1.5 p-2 rounded-lg" style={{ backgroundColor: th.quote }}>
                                        <Quote className="w-3 h-3 shrink-0" style={{ color: th.accent }} />
                                        <p className="flex-1 text-[10px] md:text-xs font-semibold line-clamp-3" style={{ color: th.text }}>"{partner.tagline}"</p>
                                    </div>
                                )}

                                <div className="flex items-center gap-3.5 md:gap-5 pt-2 border-t border-white/15 mt-auto">
                                    <div>
                                        <div className="text-[7.5px] md:text-[9px] font-extrabold" style={{ color: th.sub }}>EXPERIENCE</div>
                                        <div className="text-xs md:text-sm font-black" style={{ color: th.text }}>{partner.experienceYears || 0}+ Yrs</div>
                                    </div>
                                    <div>
                                        <div className="text-[7.5px] md:text-[9px] font-extrabold" style={{ color: th.sub }}>LISTINGS</div>
                                        <div className="text-xs md:text-sm font-black" style={{ color: th.text }}>{partner.totalListings || 0}</div>
                                    </div>
                                </div>
                            </motion.div>
                        );
                    })}
                </div>
            </section>
            )}


            {/* =========================================================
                SECTION 2: 📰 NEWS & UPDATES
            ========================================================= */}
            <section className="w-full md:border-t md:border-slate-100 md:pt-20">
                <div className="flex flex-col sm:flex-row items-start sm:items-end justify-between gap-3 mb-4 sm:mb-10 md:mb-14">
                    <div>
                        <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-indigo-50 text-indigo-700 text-xs font-extrabold tracking-wide uppercase mb-3 border border-indigo-200/60 shadow-xs">
                            <TrendingUp className="w-3.5 h-3.5 text-indigo-600" />
                            Market Intelligence
                        </div>
                        <h2 className="text-2xl sm:text-3xl md:text-4xl font-extrabold text-slate-900 tracking-tight">
                            News & Property Updates
                        </h2>
                        <p className="text-sm sm:text-base text-slate-500 font-medium mt-2 max-w-2xl leading-relaxed">
                            Stay ahead of real estate dynamics with our curated insider reports, investment strategies, and emerging corridor developments.
                        </p>
                    </div>
                    <button 
                        onClick={() => window.location.href = '#/news'} 
                        className="inline-flex items-center gap-2 px-6 py-3.5 rounded-2xl border-2 border-slate-200 text-slate-900 font-bold text-sm sm:text-base hover:bg-slate-900 hover:text-white hover:border-slate-900 active:scale-[0.98] transition-all shadow-xs shrink-0 group"
                    >
                        <span>View All Articles</span>
                        <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                    </button>
                </div>

                <div className="flex overflow-x-auto md:grid md:grid-cols-3 gap-5 md:gap-8 pb-4 md:pb-0 snap-x snap-mandatory [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                    {newsArticles.map((item, idx) => (
                        <motion.article
                            key={item._id || item.id || idx}
                            whileHover={{ y: -8 }}
                            transition={{ duration: 0.25 }}
                            onClick={() => setSelectedNews(item)}
                            className="group w-[85vw] max-w-[340px] sm:max-w-[380px] md:w-auto md:max-w-none shrink-0 md:shrink snap-start bg-white rounded-3xl border border-slate-100/90 shadow-[0_4px_20px_-4px_rgba(0,0,0,0.05)] hover:shadow-[0_24px_54px_-12px_rgba(15,23,42,0.12)] overflow-hidden flex flex-col justify-between cursor-pointer transition-all duration-300"
                        >
                            <div>
                                {/* Thumbnail Container */}
                                <div className="relative aspect-[16/10] w-full overflow-hidden bg-slate-100">
                                    <img 
                                        src={item.image} 
                                        alt={item.title} 
                                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700 ease-out"
                                    />
                                    <div className="absolute inset-0 bg-gradient-to-t from-slate-900/60 via-slate-900/10 to-transparent opacity-70 group-hover:opacity-50 transition-opacity" />
                                    
                                    <span className="absolute top-4 left-4 inline-flex items-center px-3 py-1 rounded-full bg-white/90 backdrop-blur-md text-slate-900 text-xs font-black tracking-wide shadow-md border border-white/40">
                                        {item.category}
                                    </span>

                                    <span className="absolute bottom-4 right-4 text-white font-bold text-xs bg-black/40 backdrop-blur-md px-2.5 py-1 rounded-lg">
                                        {item.readTime}
                                    </span>
                                </div>

                                {/* Content Body */}
                                <div className="p-6 sm:p-7">
                                    <div className="flex items-center gap-2 text-xs font-extrabold text-indigo-600 mb-3 uppercase tracking-wider">
                                        <Calendar className="w-3.5 h-3.5" />
                                        <span>{formatNewsDate(item.publishedAt || item.date || item.createdAt)}</span>
                                    </div>

                                    <h3 className="text-lg sm:text-xl font-extrabold text-slate-900 group-hover:text-blue-600 transition-colors leading-snug tracking-tight line-clamp-2">
                                        {item.title}
                                    </h3>

                                    <p className="mt-3 text-sm font-medium text-slate-600 leading-relaxed line-clamp-3">
                                        {item.description}
                                    </p>
                                </div>
                            </div>

                            {/* Footer Action */}
                            <div className="px-6 sm:px-7 pb-6 sm:pb-7 pt-2 flex items-center justify-between font-bold text-sm text-slate-900 group-hover:text-blue-600 transition-colors">
                                <span className="underline decoration-slate-200 group-hover:decoration-blue-500 underline-offset-4 transition-all">Read Full Report</span>
                                <div className="w-9 h-9 rounded-full bg-slate-50 group-hover:bg-blue-50 flex items-center justify-center text-slate-500 group-hover:text-blue-600 transition-all shadow-xs">
                                    <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
                                </div>
                            </div>
                        </motion.article>
                    ))}
                </div>
            </section>

            {beforeApp}

            {/* =========================================================
                SECTION 3: 📱 DOWNLOAD OUR APP (Hidden on Mobile)
            ========================================================= */}
            <section className="hidden md:block w-full pt-4 pb-6">
                <div className="relative rounded-3xl sm:rounded-[36px] bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white p-6 sm:p-10 md:p-12 lg:p-14 overflow-hidden shadow-2xl border border-slate-800/80">
                    
                    {/* Subtle Glow Mesh */}
                    <div className="absolute -right-20 -top-20 w-80 h-80 rounded-full bg-blue-500/15 blur-3xl pointer-events-none" />
                    <div className="absolute left-1/3 -bottom-20 w-72 h-72 rounded-full bg-indigo-500/15 blur-3xl pointer-events-none" />

                    <div className="relative z-10 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-8 lg:gap-12">
                        
                        {/* Left Compact Content */}
                        <div className="max-w-2xl space-y-4 sm:space-y-5">
                            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-500/20 text-blue-300 font-bold text-[11px] sm:text-xs tracking-wider uppercase border border-blue-400/20">
                                <Smartphone className="w-3.5 h-3.5 text-blue-400" />
                                Hoomzo On The Go
                            </div>

                            <h2 className="text-2xl sm:text-3xl lg:text-4xl font-black tracking-tight leading-tight sm:leading-snug">
                                Buy, sell & track <span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-400 to-amber-300">premium plots</span> anytime from your smartphone.
                            </h2>

                            <p className="text-xs sm:text-sm md:text-base text-slate-300 font-medium leading-relaxed max-w-xl">
                                Receive instant alerts for RERA plot launches, verified price drops, and chat directly with verified land advisors without spam.
                            </p>

                            {/* Compact Side-by-Side Store Buttons */}
                            <div className="pt-2 grid grid-cols-2 sm:flex items-center gap-3 sm:gap-4 max-w-sm sm:max-w-none">
                                <a 
                                    href="https://play.google.com" 
                                    target="_blank" 
                                    rel="noreferrer"
                                    className="flex items-center justify-center sm:justify-start gap-2.5 bg-white text-slate-950 px-4 py-2.5 sm:px-5 sm:py-3 rounded-xl font-bold shadow-lg hover:bg-slate-100 active:scale-[0.98] transition-all"
                                >
                                    <Download className="w-4 h-4 sm:w-5 sm:h-5 text-blue-600 shrink-0" />
                                    <div className="text-left leading-none">
                                        <p className="text-[9px] font-extrabold uppercase text-slate-500">GET IT ON</p>
                                        <p className="text-xs sm:text-sm font-black mt-0.5">Google Play</p>
                                    </div>
                                </a>

                                <a 
                                    href="https://apple.com/app-store" 
                                    target="_blank" 
                                    rel="noreferrer"
                                    className="flex items-center justify-center sm:justify-start gap-2.5 bg-slate-800 text-white px-4 py-2.5 sm:px-5 sm:py-3 rounded-xl font-bold shadow-lg hover:bg-slate-700/80 active:scale-[0.98] transition-all border border-slate-700/80"
                                >
                                    <Smartphone className="w-4 h-4 sm:w-5 sm:h-5 text-white shrink-0" />
                                    <div className="text-left leading-none">
                                        <p className="text-[9px] font-extrabold uppercase text-slate-400">DOWNLOAD ON THE</p>
                                        <p className="text-xs sm:text-sm font-black mt-0.5">App Store</p>
                                    </div>
                                </a>
                            </div>
                        </div>

                        {/* Right Desktop/Tablet QR Scanner - Hidden on mobile screens to save space and avoid redundancy */}
                        <div className="hidden lg:flex items-center gap-5 bg-white/5 backdrop-blur-md p-5 rounded-2xl border border-white/10 shadow-inner shrink-0">
                            <div className="w-28 h-28 bg-white rounded-xl p-2 flex items-center justify-center border border-slate-100 shadow-md">
                                <div className="w-full h-full border border-dashed border-slate-300 rounded-lg flex flex-col items-center justify-center p-1.5 text-slate-800 bg-slate-50">
                                    <QrCode className="w-12 h-12 text-slate-900 stroke-[1.5]" />
                                    <span className="text-[9px] font-black text-blue-600 tracking-tighter mt-1">FREE SCANNER</span>
                                </div>
                            </div>
                            <div className="max-w-[170px]">
                                <h4 className="font-extrabold text-white text-sm tracking-tight">Scan to install app</h4>
                                <p className="text-[11px] text-slate-300 font-medium mt-1 leading-normal">
                                    Point your phone camera here to get the official Hoomzo app instantly.
                                </p>
                                <span className="inline-block mt-2 text-[10px] font-bold text-emerald-400 uppercase tracking-wider">iOS & Android</span>
                            </div>
                        </div>

                    </div>
                </div>
            </section>

            {/* Interactive Article Reading Modal */}
            <AnimatePresence>
                {selectedNews && (
                    <div 
                        className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-slate-950/70 backdrop-blur-md overflow-y-auto"
                        onClick={() => setSelectedNews(null)}
                    >
                        <motion.div
                            initial={{ opacity: 0, scale: 0.95, y: 20 }}
                            animate={{ opacity: 1, scale: 1, y: 0 }}
                            exit={{ opacity: 0, scale: 0.95, y: 20 }}
                            onClick={(e) => e.stopPropagation()}
                            className="bg-white w-full max-w-3xl rounded-3xl overflow-hidden shadow-2xl border border-slate-200 my-8 flex flex-col max-h-[90vh]"
                        >
                            {/* Modal Header Bar */}
                            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-slate-50/70">
                                <div className="flex items-center gap-2">
                                    <span className="px-3 py-1 rounded-full bg-blue-100 text-blue-700 font-extrabold text-xs">
                                        {selectedNews.category}
                                    </span>
                                    <span className="text-xs text-slate-500 font-semibold flex items-center gap-1">
                                        <Clock className="w-3.5 h-3.5" />
                                        {selectedNews.readTime}
                                    </span>
                                </div>
                                <div className="flex items-center gap-2">
                                    <button
                                        onClick={() => handleShareNews(selectedNews)}
                                        className="p-2 text-slate-500 hover:text-slate-800 hover:bg-slate-100 rounded-xl transition-colors"
                                        title="Share article link"
                                    >
                                        {copiedNews ? <Check className="w-5 h-5 text-emerald-600" /> : <Share2 className="w-5 h-5" />}
                                    </button>
                                    <button
                                        onClick={() => setSelectedNews(null)}
                                        className="p-2 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-xl transition-colors"
                                    >
                                        <X className="w-5 h-5" />
                                    </button>
                                </div>
                            </div>

                            {/* Modal Body */}
                            <div className="overflow-y-auto p-6 sm:p-8 space-y-6">
                                <div className="relative aspect-[16/9] w-full rounded-2xl overflow-hidden shadow-md">
                                    <img
                                        src={selectedNews.image}
                                        alt={selectedNews.title}
                                        className="w-full h-full object-cover"
                                    />
                                </div>

                                <div>
                                    <div className="flex items-center gap-2 text-xs font-bold text-slate-400 mb-2">
                                        <Calendar className="w-3.5 h-3.5" />
                                        <span>Published on {formatNewsDate(selectedNews.publishedAt || selectedNews.date || selectedNews.createdAt)}</span>
                                    </div>
                                    <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 leading-tight">
                                        {selectedNews.title}
                                    </h2>
                                </div>

                                <div className="p-4 rounded-2xl bg-blue-50/70 border border-blue-100 text-blue-950 font-medium text-sm sm:text-base leading-relaxed">
                                    {selectedNews.description}
                                </div>

                                <div className="prose prose-slate max-w-none text-slate-700 leading-relaxed space-y-4">
                                    {selectedNews.content ? (
                                        selectedNews.content.split('\n\n').map((paragraph, idx) => (
                                            <p key={idx} className="text-base text-slate-700 leading-relaxed font-normal">
                                                {paragraph}
                                            </p>
                                        ))
                                    ) : (
                                        <p className="text-base text-slate-700 leading-relaxed">
                                            {selectedNews.description}
                                        </p>
                                    )}
                                </div>
                            </div>

                            {/* Modal Footer */}
                            <div className="p-4 px-6 border-t border-slate-100 bg-slate-50 flex items-center justify-between">
                                <span className="text-xs font-medium text-slate-400">Hoomzo Real Estate Intelligence</span>
                                <div className="flex items-center gap-3">
                                    <button
                                        onClick={() => {
                                            setSelectedNews(null);
                                            window.location.href = '#/news';
                                        }}
                                        className="text-xs font-bold text-blue-600 hover:underline"
                                    >
                                        View All News →
                                    </button>
                                    <button
                                        onClick={() => setSelectedNews(null)}
                                        className="px-5 py-2.5 rounded-xl bg-slate-900 text-white font-bold text-xs hover:bg-slate-800 transition-colors"
                                    >
                                        Close Story
                                    </button>
                                </div>
                            </div>
                        </motion.div>
                    </div>
                )}
            </AnimatePresence>

        </div>
    );
};

export default HomeBottomSections;
