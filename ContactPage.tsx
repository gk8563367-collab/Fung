import React, { useState } from 'react';
import { ArrowLeft, CheckCircle2, Mail, Send } from 'lucide-react';

interface StaticPageProps {
  onBackHome: () => void;
}

export const ContactPage: React.FC<StaticPageProps> = ({ onBackHome }) => {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [topic, setTopic] = useState('Game Feedback');
  const [message, setMessage] = useState('');
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !email.trim() || !message.trim()) return;
    setSubmitted(true);
  };

  return (
    <main className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <button
        type="button"
        onClick={onBackHome}
        className="inline-flex items-center gap-2 text-sm font-medium text-slate-300 hover:text-white cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" />
        Back to Games
      </button>

      <section className="bg-[#161A23] border border-white/10 rounded-2xl p-6 sm:p-10 space-y-6">
        <div>
          <p className="text-xs font-semibold text-[#F97316] mb-2">Get in Touch</p>
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-white">
            Contact STREET KING GAMES
          </h1>
          <p className="text-sm text-slate-400 mt-2">
            Have a bug report, game suggestion, or partnership inquiry? Send us a note below.
          </p>
        </div>

        {submitted ? (
          <div className="bg-emerald-950/50 border border-emerald-500/30 rounded-xl p-6 text-center space-y-3">
            <CheckCircle2 className="w-10 h-10 text-emerald-400 mx-auto" />
            <h2 className="font-display text-xl font-bold text-white">Message Received</h2>
            <p className="text-sm text-slate-300">
              Thanks, {name}. Your {topic.toLowerCase()} note has been logged for our team.
            </p>
            <button
              type="button"
              onClick={() => {
                setSubmitted(false);
                setName('');
                setEmail('');
                setMessage('');
              }}
              className="px-4 py-2 rounded-lg bg-[#F97316] text-white text-sm font-semibold cursor-pointer"
            >
              Send Another Message
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5" htmlFor="contact-name">
                  Your Name
                </label>
                <input
                  id="contact-name"
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Alex Rivera"
                  className="w-full h-11 px-3.5 rounded-lg bg-[#0E1016] border border-white/10 text-sm text-white focus:outline-none focus:border-[#F97316]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5" htmlFor="contact-email">
                  Email Address
                </label>
                <input
                  id="contact-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full h-11 px-3.5 rounded-lg bg-[#0E1016] border border-white/10 text-sm text-white focus:outline-none focus:border-[#F97316]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5" htmlFor="contact-topic">
                Topic
              </label>
              <select
                id="contact-topic"
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                className="w-full h-11 px-3.5 rounded-lg bg-[#0E1016] border border-white/10 text-sm text-white focus:outline-none focus:border-[#F97316]"
              >
                <option value="Game Feedback">Game Feedback</option>
                <option value="Bug Report">Bug Report</option>
                <option value="Submit a New Game">Submit a New Game</option>
                <option value="Advertising Inquiry">Advertising Inquiry</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5" htmlFor="contact-msg">
                Message
              </label>
              <textarea
                id="contact-msg"
                required
                rows={4}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Tell us what is on your mind..."
                className="w-full p-3.5 rounded-lg bg-[#0E1016] border border-white/10 text-sm text-white focus:outline-none focus:border-[#F97316]"
              />
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-2">
              <div className="inline-flex items-center gap-2 text-xs text-slate-400">
                <Mail className="w-4 h-4 text-[#F97316]" />
                <span>Direct: hello@streetkinggames.com</span>
              </div>
              <button
                type="submit"
                className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-lg bg-[#F97316] hover:bg-[#ea580c] text-white font-display font-bold text-sm transition-colors cursor-pointer"
              >
                <Send className="w-4 h-4" />
                Send Message
              </button>
            </div>
          </form>
        )}
      </section>
    </main>
  );
};
