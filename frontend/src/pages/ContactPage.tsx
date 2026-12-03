import React, { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ArrowLeft, ArrowRight, Check, Loader2, MapPin, ShieldCheck } from 'lucide-react';

import { addDoc, collection, serverTimestamp } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useAuth } from '../context/AuthContext';
import { Link } from 'react-router-dom';

const SCOPES = [
  { id: 'research', label: 'Quantum ML Research Benchmark', detail: 'Evaluate our 4-qubit PennyLane pipeline on custom crop pathology datasets.' },
  { id: 'gazebo', label: 'Gazebo Robotics Digital Twin Pilot', detail: 'Deploy the 3D rover simulation, 360° LiDAR corridor, and WebSocket control stack.' },
  { id: 'voice', label: 'Bilingual Kannada / English Voice Extension', detail: 'Customize local Ollama RAG crop advisories and regional neural speech synthesis.' },
  { id: 'advisory', label: 'Agronomy & Extension Integration', detail: 'Connect Kanmani diagnostics with local agricultural university review workflows.' },
];

export const ContactPage: React.FC = () => {
  const {user} = useAuth();
  const [submitError, setSubmitError] = useState('');
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [scope, setScope] = useState<string>('research');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [org, setOrg] = useState('');
  const [notes, setNotes] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [receipt, setReceipt] = useState<{ referenceId: string; receivedAt: string } | null>(null);

  const stepPanelRef = useRef<HTMLDivElement | null>(null);
  const submitBtnRef = useRef<HTMLButtonElement | null>(null);

  // Smooth GPU step transition
  useEffect(() => {
    const panel = stepPanelRef.current;
    if (!panel || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const ctx = gsap.context(() => {
      gsap.fromTo(
        panel,
        { autoAlpha: 0, x: 18 },
        { autoAlpha: 1, x: 0, duration: 0.36, ease: 'power3.out', clearProps: 'transform' }
      );
    }, stepPanelRef);
    return () => ctx.revert();
  }, [step, receipt]);

  // Subtle magnetic pull on primary submit button
  useEffect(() => {
    const btn = submitBtnRef.current;
    if (!btn || !window.matchMedia('(min-width: 1024px) and (pointer: fine) and (prefers-reduced-motion: no-preference)').matches) return;
    const xTo = gsap.quickTo(btn, 'x', { duration: 0.35, ease: 'power3.out' });
    const yTo = gsap.quickTo(btn, 'y', { duration: 0.35, ease: 'power3.out' });
    const onMove = (e: PointerEvent) => {
      const r = btn.getBoundingClientRect();
      xTo(((e.clientX - r.left) / r.width - 0.5) * 10);
      yTo(((e.clientY - r.top) / r.height - 0.5) * 8);
    };
    const onLeave = () => {
      xTo(0);
      yTo(0);
    };
    btn.addEventListener('pointermove', onMove, { passive: true });
    btn.addEventListener('pointerleave', onLeave, { passive: true });
    return () => {
      btn.removeEventListener('pointermove', onMove);
      btn.removeEventListener('pointerleave', onLeave);
      xTo.tween.kill(); yTo.tween.kill(); gsap.set(btn, {clearProps:'transform'});
    };
  }, [step]);

  const validateStep2 = (): boolean => {
    const next: Record<string, string> = {};
    if (name.trim().length < 2) next.name = 'Enter your full name (at least 2 characters).';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) next.email = 'Enter a valid email address.';
    if (org.trim().length < 2) next.org = 'Enter your farm, university, or organization name.';
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleContinue = () => {
    if (step === 1) {
      setStep(2);
    } else if (step === 2 && validateStep2()) {
      setStep(3);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateStep2()) {
      setStep(2);
      return;
    }
    setSubmitError('');
    if (!user || !db) { setSubmitError('Sign in before sending your request. Your details are kept on this page.'); return; }
    if (email.trim().toLowerCase() !== user.email.toLowerCase()) {setSubmitError('Use your signed-in email address for this request.');return;}
    setSubmitting(true);
    try {
      const result = await addDoc(collection(db,'kanmaniUsers',user.id,'inquiries'), {
        scope,name:name.trim(),email:user.email,organization:org.trim(),notes:notes.trim(),createdAt:serverTimestamp(),
      });
      setReceipt({referenceId:result.id,receivedAt:new Date().toISOString()});
    } catch { setSubmitError('Your request was not saved. Check your connection and try again.'); }
    finally {setSubmitting(false);}
  };

  return (
    <div className="mx-auto max-w-7xl px-4 pt-12 pb-24 sm:px-8">
      <div className="grid grid-cols-1 gap-12 lg:grid-cols-12">
        {/* Left Editorial Context */}
        <div className="lg:col-span-5">
          <h1
            className="font-display font-bold tracking-[-0.03em] text-[var(--text-primary)]"
            style={{ fontSize: 'var(--type-hero)', lineHeight: 1.04 }}
          >
            Start a technical field pilot
          </h1>
          <p className="mt-4 max-w-[48ch] text-base leading-relaxed text-[var(--text-secondary)]">
            Share your crop dataset, robotics lab environment, or Kannada extension requirements.
            We respond with reproducible benchmarks and deployment documentation.
          </p>

          <div className="mt-8 space-y-4 rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6">
            <div className="flex items-start gap-3">
              <MapPin className="mt-0.5 h-5 w-5 shrink-0 text-[var(--accent-primary)]" aria-hidden="true" />
              <div>
                <div className="font-display text-sm font-bold text-[var(--text-primary)]">
                  Kanmani Robotics &amp; QML Lab
                </div>
                <div className="text-xs text-[var(--text-secondary)]">
                  Bengaluru &amp; Karnataka Precision Agriculture Corridor
                </div>
              </div>
            </div>
            <div className="flex items-start gap-3 border-t border-[var(--border-subtle)] pt-4">
              <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-[var(--status-success)]" aria-hidden="true" />
              <div className="text-xs leading-relaxed text-[var(--text-secondary)]">
                Requests are stored privately in Firebase under your account. Only submit details you want the Kanmani project to retain.
              </div>
            </div>
          </div>
        </div>

        {/* Right 3-Step Interactive Form */}
        <div className="lg:col-span-7">
          <div className="rounded-[2rem] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 shadow-[0_18px_46px_color-mix(in_srgb,var(--text-primary)_7%,transparent)] sm:p-9">
            {!receipt ? (
              <form onSubmit={handleSubmit} noValidate>
                {!user && (
                  <p className="mb-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-4 py-2.5 text-sm text-[var(--text-secondary)]">
                    Requests are private.{' '}
                    <Link to="/login" className="font-semibold text-[var(--accent-primary)] underline">
                      Sign in
                    </Link>{' '}
                    before completing this form.
                  </p>
                )}
                {submitError && (
                  <p role="alert" className="mb-4 rounded-xl border border-[var(--status-error)]/30 bg-[var(--bg-canvas)] px-4 py-2.5 text-sm font-medium text-[var(--status-error)]">
                    {submitError}
                  </p>
                )}
                {/* GPU-Only ScaleX Step Progress */}
                <div className="mb-8">
                  <div className="flex items-center justify-between font-mono text-xs text-[var(--text-secondary)]">
                    <span>Step {step} of 3</span>
                    <span>
                      {step === 1 ? 'Choose scope' : step === 2 ? 'Contact details' : 'Review & confirm'}
                    </span>
                  </div>
                  <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-elevated)]">
                    <div
                      className="h-full origin-left rounded-full bg-[var(--accent-primary)] transition-transform duration-300"
                      style={{ transform: `scaleX(${step / 3})` }}
                    />
                  </div>
                </div>

                <div ref={stepPanelRef}>
                  {step === 1 && (
                    <div className="space-y-3">
                      <h2 className="font-display text-xl font-bold text-[var(--text-primary)]">
                        What are you evaluating?
                      </h2>
                      <div className="mt-4 grid grid-cols-1 gap-3">
                        {SCOPES.map((item) => {
                          const selected = scope === item.id;
                          return (
                            <button
                              key={item.id}
                              type="button"
                              aria-pressed={selected}
                              onClick={() => setScope(item.id)}
                              className={`rounded-2xl border p-4 text-left transition-colors ${
                                selected
                                  ? 'border-[var(--accent-primary)] bg-[var(--accent-tint)]'
                                  : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--accent-primary)]/50'
                              }`}
                            >
                              <div className="flex items-center justify-between">
                                <span className="font-display text-sm font-bold text-[var(--text-primary)]">
                                  {item.label}
                                </span>
                                <span
                                  className={`flex h-5 w-5 items-center justify-center rounded-full border ${
                                    selected
                                      ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] text-[var(--accent-contrast)]'
                                      : 'border-[var(--border-strong)]'
                                  }`}
                                >
                                  {selected && <Check className="h-3 w-3" aria-hidden="true" />}
                                </span>
                              </div>
                              <p className="mt-1 text-xs text-[var(--text-secondary)]">{item.detail}</p>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {step === 2 && (
                    <div className="space-y-4">
                      <h2 className="font-display text-xl font-bold text-[var(--text-primary)]">
                        Your contact and lab details
                      </h2>

                      <div>
                        <label htmlFor="contact-name" className="block font-display text-xs font-semibold text-[var(--text-primary)]">
                          Full name
                        </label>
                        <input
                          id="contact-name" maxLength={120} autoComplete="name"
                          type="text"
                          value={name}
                          onChange={(e) => {
                            setName(e.target.value);
                            setErrors((prev) => ({ ...prev, name: '' }));
                          }}
                          aria-invalid={Boolean(errors.name)}
                          aria-describedby={errors.name ? 'contact-name-err' : undefined}
                          placeholder="Dr. Ananya Rao"
                          className="mt-1.5 w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-4 py-3 text-sm text-[var(--text-primary)] outline-none transition-colors focus:border-[var(--accent-primary)] focus:bg-[var(--bg-surface)]"
                        />
                        {errors.name && (
                          <p id="contact-name-err" className="mt-1 text-xs text-[var(--status-error)]">
                            {errors.name}
                          </p>
                        )}
                      </div>

                      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <div>
                          <label htmlFor="contact-email" className="block font-display text-xs font-semibold text-[var(--text-primary)]">
                            Work email
                          </label>
                          <input
                            id="contact-email" maxLength={180} autoComplete="email"
                            type="email"
                            value={email}
                            onChange={(e) => {
                              setEmail(e.target.value);
                              setErrors((prev) => ({ ...prev, email: '' }));
                            }}
                            aria-invalid={Boolean(errors.email)}
                            aria-describedby={errors.email ? 'contact-email-err' : undefined}
                            placeholder="ananya@agrolab.org"
                            className="mt-1.5 w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-4 py-3 text-sm text-[var(--text-primary)] outline-none transition-colors focus:border-[var(--accent-primary)] focus:bg-[var(--bg-surface)]"
                          />
                          {errors.email && (
                            <p id="contact-email-err" className="mt-1 text-xs text-[var(--status-error)]">
                              {errors.email}
                            </p>
                          )}
                        </div>

                        <div>
                          <label htmlFor="contact-org" className="block font-display text-xs font-semibold text-[var(--text-primary)]">
                            Organization or farm
                          </label>
                          <input
                            id="contact-org" maxLength={160} autoComplete="organization"
                            type="text"
                            value={org}
                            onChange={(e) => {
                              setOrg(e.target.value);
                              setErrors((prev) => ({ ...prev, org: '' }));
                            }}
                            aria-invalid={Boolean(errors.org)}
                            aria-describedby={errors.org ? 'contact-org-err' : undefined}
                            placeholder="UAS Bengaluru Precision Lab"
                            className="mt-1.5 w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-4 py-3 text-sm text-[var(--text-primary)] outline-none transition-colors focus:border-[var(--accent-primary)] focus:bg-[var(--bg-surface)]"
                          />
                          {errors.org && (
                            <p id="contact-org-err" className="mt-1 text-xs text-[var(--status-error)]">
                              {errors.org}
                            </p>
                          )}
                        </div>
                      </div>

                      <div>
                        <label htmlFor="contact-notes" className="block font-display text-xs font-semibold text-[var(--text-primary)]">
                          Project goals (optional)
                        </label>
                        <textarea
                          id="contact-notes" maxLength={2000}
                          rows={3}
                          value={notes}
                          onChange={(e) => setNotes(e.target.value)}
                          placeholder="Tell us about your crop varieties, rover hardware, or evaluation timeline."
                          className="mt-1.5 w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-4 py-3 text-sm text-[var(--text-primary)] outline-none transition-colors focus:border-[var(--accent-primary)] focus:bg-[var(--bg-surface)]"
                        />
                      </div>
                    </div>
                  )}

                  {step === 3 && (
                    <div className="space-y-4">
                      <h2 className="font-display text-xl font-bold text-[var(--text-primary)]">
                        Review your pilot request
                      </h2>
                      <dl className="divide-y divide-[var(--border-subtle)] rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-5 text-sm">
                        <div className="flex justify-between gap-4 py-3">
                          <dt className="text-[var(--text-secondary)]">Scope</dt>
                          <dd className="font-semibold text-[var(--text-primary)]">
                            {SCOPES.find((s) => s.id === scope)?.label}
                          </dd>
                        </div>
                        <div className="flex justify-between gap-4 py-3">
                          <dt className="text-[var(--text-secondary)]">Contact</dt>
                          <dd className="font-semibold text-[var(--text-primary)]">
                            {name} ({email})
                          </dd>
                        </div>
                        <div className="flex justify-between gap-4 py-3">
                          <dt className="text-[var(--text-secondary)]">Organization</dt>
                          <dd className="font-semibold text-[var(--text-primary)]">{org}</dd>
                        </div>
                        {notes.trim() && (
                          <div className="py-3">
                            <dt className="text-[var(--text-secondary)]">Notes</dt>
                            <dd className="mt-1 text-[var(--text-primary)]">{notes}</dd>
                          </div>
                        )}
                      </dl>
                    </div>
                  )}
                </div>

                {/* Action Footer */}
                <div className="mt-8 flex items-center justify-between gap-3 border-t border-[var(--border-subtle)] pt-6">
                  {step > 1 ? (
                    <button
                      type="button"
                      onClick={() => setStep((s) => (s === 3 ? 2 : 1))}
                      className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-strong)] px-4 py-2.5 font-display text-xs font-semibold text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-elevated)]"
                    >
                      <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" /> Back
                    </button>
                  ) : (
                    <span />
                  )}

                  {step < 3 ? (
                    <button
                      type="button"
                      onClick={handleContinue}
                      className="inline-flex items-center gap-2 rounded-full bg-[var(--accent-primary)] px-6 py-2.5 font-display text-sm font-semibold text-[var(--accent-contrast)] transition-colors hover:bg-[var(--accent-hover)]"
                    >
                      Continue <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </button>
                  ) : (
                    <button
                      ref={submitBtnRef}
                      type="submit"
                      disabled={submitting}
                      className="inline-flex items-center gap-2 rounded-full bg-[var(--accent-primary)] px-7 py-3 font-display text-sm font-semibold text-[var(--accent-contrast)] transition-colors hover:bg-[var(--accent-hover)] disabled:opacity-60"
                    >
                      {submitting ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> Sending request
                        </>
                      ) : (
                        <>
                          Send pilot request <Check className="h-4 w-4" aria-hidden="true" />
                        </>
                      )}
                    </button>
                  )}
                </div>
              </form>
            ) : (
              <div ref={stepPanelRef} className="py-6 text-center">
                <svg viewBox="0 0 80 80" className="mx-auto h-16 w-16" role="img" aria-label="Request confirmed">
                  <circle cx="40" cy="40" r="36" fill="var(--accent-tint)" stroke="var(--status-success)" strokeWidth="2.5" />
                  <path
                    d="M 24 41 L 35 52 L 56 29"
                    fill="none"
                    stroke="var(--status-success)"
                    strokeWidth="4"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
                <h2 className="mt-5 font-display text-2xl font-bold text-[var(--text-primary)]">
                  Pilot request logged
                </h2>
                <p className="mx-auto mt-2 max-w-md text-sm text-[var(--text-secondary)]">
                  Thank you, <strong className="text-[var(--text-primary)]">{name}</strong>. Your
                  inquiry for <strong className="text-[var(--text-primary)]">{org}</strong> has been
                  recorded under reference{' '}
                  <code className="rounded bg-[var(--accent-tint)] px-2 py-0.5 font-mono text-xs font-bold text-[var(--accent-primary)]">
                    {receipt.referenceId}
                  </code>
                  .
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setReceipt(null);
                    setStep(1);
                    setNotes('');
                  }}
                  className="mt-6 rounded-full border border-[var(--border-strong)] px-5 py-2.5 font-display text-xs font-semibold text-[var(--text-primary)] transition-colors hover:border-[var(--accent-primary)] hover:bg-[var(--accent-tint)]"
                >
                  Submit another inquiry
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

