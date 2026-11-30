import React, { useState, useEffect, useRef, useMemo } from 'react';
import { MessageCircle, Save, RotateCcw, Loader2 } from 'lucide-react';
import toast from 'react-hot-toast';
import adminService from '../../../services/adminService';
import { DEFAULT_LEAD_TEMPLATE, LEAD_TEMPLATE_PLACEHOLDERS, fillLeadTemplate } from '../../../utils/whatsapp';

const MAX_LEN = 3000;
const SAMPLE_VALUES = Object.fromEntries(LEAD_TEMPLATE_PLACEHOLDERS.map((p) => [p.key, p.example]));

// Renders WhatsApp *bold* / _italic_ the way the chat shows it
const WhatsAppText = ({ text }) => (
    <>
        {text.split('\n').map((line, i) => (
            <div key={i} className="min-h-[1.2em]">
                {line.split(/(\*[^*\n]+\*|_[^_\n]+_)/g).map((part, j) => {
                    if (/^\*[^*]+\*$/.test(part)) return <strong key={j}>{part.slice(1, -1)}</strong>;
                    if (/^_[^_]+_$/.test(part)) return <em key={j}>{part.slice(1, -1)}</em>;
                    return <React.Fragment key={j}>{part}</React.Fragment>;
                })}
            </div>
        ))}
    </>
);

const AdminLeadWhatsApp = () => {
    const [template, setTemplate] = useState(DEFAULT_LEAD_TEMPLATE);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const textRef = useRef(null);

    useEffect(() => {
        (async () => {
            try {
                const res = await adminService.getPlatformSettings();
                if (res.success && res.settings?.leadWhatsAppTemplate) setTemplate(res.settings.leadWhatsAppTemplate);
            } catch {
                toast.error('Failed to load WhatsApp message');
            } finally {
                setLoading(false);
            }
        })();
    }, []);

    const preview = useMemo(() => fillLeadTemplate(template, SAMPLE_VALUES), [template]);

    // Insert {placeholder} at the cursor
    const insert = (key) => {
        const el = textRef.current;
        const token = `{${key}}`;
        if (!el) { setTemplate((t) => t + token); return; }
        const start = el.selectionStart ?? template.length;
        const end = el.selectionEnd ?? template.length;
        const next = template.slice(0, start) + token + template.slice(end);
        setTemplate(next);
        requestAnimationFrame(() => {
            el.focus();
            el.setSelectionRange(start + token.length, start + token.length);
        });
    };

    const save = async () => {
        if (!template.trim()) {
            toast.error('Message cannot be empty');
            return;
        }
        try {
            setSaving(true);
            // Saving the untouched default stores '' so future default improvements still apply
            const value = template.trim() === DEFAULT_LEAD_TEMPLATE ? '' : template;
            await adminService.updatePlatformSettings({ leadWhatsAppTemplate: value });
            toast.success('WhatsApp message saved');
        } catch (error) {
            toast.error(error.response?.data?.message || 'Failed to save message');
        } finally {
            setSaving(false);
        }
    };

    if (loading) {
        return (
            <div className="flex items-center justify-center py-24 text-gray-500">
                <Loader2 className="animate-spin mr-2" size={20} /> Loading...
            </div>
        );
    }

    return (
        <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                    <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
                        <MessageCircle className="text-[#25D366]" size={24} /> WhatsApp Lead Message
                    </h1>
                    <p className="text-sm text-gray-500 mt-1">
                        This message opens in WhatsApp when a partner taps the WhatsApp button on an enquiry (website and app).
                        Words in {'{curly brackets}'} are replaced with that enquiry's property details.
                    </p>
                </div>
                <div className="flex gap-2 shrink-0">
                    <button
                        type="button"
                        onClick={() => setTemplate(DEFAULT_LEAD_TEMPLATE)}
                        className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg border border-gray-200 bg-white text-sm font-semibold text-gray-700 hover:bg-gray-50"
                    >
                        <RotateCcw size={15} /> Reset to default
                    </button>
                    <button
                        type="button"
                        onClick={save}
                        disabled={saving}
                        className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-black text-white text-sm font-semibold hover:bg-gray-800 disabled:opacity-60"
                    >
                        {saving ? <Loader2 size={15} className="animate-spin" /> : <Save size={15} />} Save
                    </button>
                </div>
            </div>

            <div className="grid lg:grid-cols-2 gap-6">
                {/* Editor */}
                <div className="bg-white border border-gray-200 rounded-xl p-4 space-y-3">
                    <div className="flex items-center justify-between">
                        <label className="text-sm font-bold text-gray-800">Message</label>
                        <span className={`text-xs ${template.length > MAX_LEN ? 'text-red-600 font-bold' : 'text-gray-400'}`}>
                            {template.length}/{MAX_LEN}
                        </span>
                    </div>
                    <textarea
                        ref={textRef}
                        value={template}
                        onChange={(e) => setTemplate(e.target.value)}
                        maxLength={MAX_LEN}
                        rows={16}
                        className="w-full p-3 border border-gray-200 rounded-lg outline-none focus:ring-2 focus:ring-black text-sm font-mono leading-relaxed resize-y"
                    />
                    <p className="text-xs text-gray-500">
                        Tip: wrap text in *stars* for <strong>bold</strong> and _underscores_ for <em>italic</em> in WhatsApp.
                    </p>

                    <div>
                        <p className="text-xs font-bold text-gray-700 uppercase tracking-wide mb-2">Click to insert</p>
                        <div className="flex flex-wrap gap-2">
                            {LEAD_TEMPLATE_PLACEHOLDERS.map((p) => (
                                <button
                                    key={p.key}
                                    type="button"
                                    onClick={() => insert(p.key)}
                                    title={`e.g. ${p.example}`}
                                    className="px-2.5 py-1.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold hover:bg-emerald-100"
                                >
                                    <span className="font-mono">{`{${p.key}}`}</span>
                                    <span className="text-emerald-600 font-normal"> · {p.label}</span>
                                </button>
                            ))}
                        </div>
                    </div>
                </div>

                {/* Preview */}
                <div className="bg-[#E5DDD5] border border-gray-200 rounded-xl p-4">
                    <p className="text-xs font-bold text-gray-700 uppercase tracking-wide mb-3">Preview (sample PG enquiry)</p>
                    <div className="max-w-md ml-auto bg-[#DCF8C6] rounded-lg rounded-tr-none p-3 shadow-sm text-[13.5px] text-gray-900 leading-snug break-words">
                        <WhatsAppText text={preview} />
                    </div>
                    <p className="text-[11px] text-gray-600 mt-3">
                        For rent, sale and plot enquiries, {'{price}'} and {'{details}'} automatically show rent / BHK / area / facing instead of meals and sharing.
                    </p>
                </div>
            </div>
        </div>
    );
};

export default AdminLeadWhatsApp;
