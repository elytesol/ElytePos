import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Cloud,
  Copy,
  Download,
  ExternalLink,
  KeyRound,
  LayoutDashboard,
  Loader2,
  Lock,
  Monitor,
  ShieldCheck,
  Smartphone,
  Terminal,
} from 'lucide-react';
import { api } from '../api';
import {
  BUSINESS_TYPES,
  DURATIONS,
  PLANS,
  PLATFORMS,
  discountFor,
  formatKES,
  normalizePhone,
  priceFor,
} from '../constants';
import BusinessTypeIcon from '../components/BusinessTypeIcon';
import LicenseCard from '../components/LicenseCard';
import StatusBadge from '../components/StatusBadge';
import { useToast } from '../components/Toast';

const STEP_LABELS = ['Business', 'Platform', 'Plan', 'Payment'];

const PLATFORM_ICONS = { windows: Monitor, linux: Terminal, online: Cloud };

function PlatformGlyph({ id, size = 26 }) {
  const Icon = PLATFORM_ICONS[id] || Monitor;
  return <Icon size={size} strokeWidth={1.9} />;
}

function Stepper({ current }) {
  return (
    <div className="stepper" aria-label="Checkout progress">
      {STEP_LABELS.map((label, index) => {
        const number = index + 1;
        const state = number === current ? 'current' : number < current ? 'done' : 'upcoming';
        return (
          <div key={label} className={`stepper-item stepper-${state}`}>
            <span className="stepper-circle">
              {state === 'done' ? <Check size={15} strokeWidth={3} /> : number}
            </span>
            <span className="stepper-label">{label}</span>
            {index < STEP_LABELS.length - 1 && <span className="stepper-line" aria-hidden="true" />}
          </div>
        );
      })}
    </div>
  );
}

function EmptyPlans({ onRetry }) {
  return (
    <div className="inline-empty">
      <AlertCircle size={26} />
      <h3>Plans are unavailable right now</h3>
      <p>Check your connection and try again — your selections have been saved.</p>
      <button className="btn btn-outline btn-sm" onClick={onRetry}>
        Retry
      </button>
    </div>
  );
}

export default function Checkout() {
  const toast = useToast();

  const [step, setStep] = useState(1);
  const [businessTypes, setBusinessTypes] = useState(BUSINESS_TYPES);
  const [businessType, setBusinessType] = useState('');
  const [platform, setPlatform] = useState('');
  const [plans, setPlans] = useState([]);
  const [plansLoading, setPlansLoading] = useState(false);
  const [plansError, setPlansError] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [planId, setPlanId] = useState(null);
  const [duration, setDuration] = useState(12);
  const [form, setForm] = useState({ phone: '', name: '', email: '', company: '' });
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [order, setOrder] = useState(null);
  const [payStatus, setPayStatus] = useState('pending');
  const [paymentMessage, setPaymentMessage] = useState('');
  const [licenseKey, setLicenseKey] = useState('');
  const [delivery, setDelivery] = useState({ hosted: null, download: null });

  useEffect(() => {
    let active = true;
    api
      .get('/business-types')
      .then((response) => {
        if (active && Array.isArray(response?.data) && response.data.length) {
          const merged = response.data.map((type) => {
            const fallback = BUSINESS_TYPES.find((item) => item.slug === type.slug) || {};
            return { ...fallback, ...type };
          });
          setBusinessTypes(merged);
        }
      })
      .catch(() => {
        /* Fallback catalogue keeps checkout usable in preview. */
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (step < 3 || !businessType || !platform) return undefined;
    let active = true;
    setPlansLoading(true);
    setPlansError(false);
    api
      .get(`/plans?business_type=${encodeURIComponent(businessType)}&platform=${encodeURIComponent(platform)}`)
      .then((response) => {
        if (!active) return;
        const live = Array.isArray(response?.data) ? response.data : [];
        if (live.length) {
          setPlans(
            live.map((plan) => {
              const fallback = PLANS.find((item) => item.id === plan.id || item.tier === plan.tier) || {};
              return {
                ...fallback,
                ...plan,
                features: plan.features?.length ? plan.features : fallback.features || [],
                supported_platforms: plan.supported_platforms?.length
                  ? plan.supported_platforms
                  : fallback.supported_platforms || [],
              };
            }),
          );
        } else {
          setPlans(PLANS);
        }
      })
      .catch(() => {
        if (active) {
          setPlansError(true);
          setPlans(PLANS);
        }
      })
      .finally(() => {
        if (active) setPlansLoading(false);
      });
    return () => {
      active = false;
    };
  }, [step, businessType, platform, reloadKey]);

  /* Poll the order until M-Pesa confirms payment or the order fails. */
  useEffect(() => {
    if (!order?.order_id || payStatus === 'paid' || payStatus === 'failed') return undefined;
    let active = true;

    const poll = async () => {
      try {
        const response = await api.get(`/checkout/status/${encodeURIComponent(order.order_id)}`);
        if (!active) return;
        const status = String(response?.status || response?.data?.status || 'pending').toLowerCase();
        if (status === 'paid') {
          setPayStatus('paid');
          setLicenseKey(
            response?.license_key || response?.data?.license_key || response?.data?.licenseKey || '',
          );
          setDelivery({
            hosted: response?.hosted || response?.data?.hosted || null,
            download: response?.download || response?.data?.download || null,
          });
          setPaymentMessage(response?.message || 'Payment confirmed. Your licence is ready.');
          toast.success('Payment confirmed — your ElytePOS licence is ready.', 'M-Pesa received');
        } else if (status === 'failed') {
          setPayStatus('failed');
          setPaymentMessage(response?.message || 'This payment was not completed. Please try again.');
          toast.error('Payment failed. You can retry with the same plan.');
        } else {
          setPayStatus('pending');
        }
      } catch {
        /* A temporary network error must not stop the polling loop. */
      }
    };

    poll();
    const interval = setInterval(poll, 3000);
    return () => {
      active = false;
      clearInterval(interval);
    };
  }, [order?.order_id, payStatus, toast]);

  /* DEMO_MODE: simulate the Daraja callback so preview works without credentials. */
  useEffect(() => {
    if (!order?.demo || !order?.order_id || payStatus === 'paid') return undefined;
    const timer = setTimeout(async () => {
      try {
        await api.post('/mpesa/demo-confirm', {
          order_id: order.order_id,
          mpesa_receipt: `DEMO${Date.now().toString().slice(-8)}`,
        });
      } catch (error) {
        toast.error(`Demo confirmation failed: ${error.message}`);
      }
    }, 1800);
    return () => clearTimeout(timer);
  }, [order?.order_id, order?.demo, payStatus, toast]);

  const selectedPlan = useMemo(
    () => plans.find((plan) => String(plan.id) === String(planId)) || PLANS.find((plan) => plan.id === planId),
    [plans, planId],
  );
  const selectedBusiness = businessTypes.find((type) => type.slug === businessType);
  const selectedPlatform = PLATFORMS.find((item) => item.id === platform);
  const total = priceFor(selectedPlan?.monthly_price, duration);
  const canContinue = step === 1 ? Boolean(businessType) : step === 2 ? Boolean(platform) : Boolean(planId);

  const updateForm = (field) => (event) => {
    setForm((current) => ({ ...current, [field]: event.target.value }));
    setFormError('');
  };

  const submitPayment = async (event) => {
    event.preventDefault();
    if (!form.phone.trim()) {
      setFormError('Enter the M-Pesa phone number that will pay.');
      return;
    }
    if (!/^\d{9,12}$/.test(normalizePhone(form.phone))) {
      setFormError('Enter a valid Kenyan phone number, e.g. 0712 345 678.');
      return;
    }
    setSubmitting(true);
    setFormError('');
    try {
      const response = await api.post('/checkout/stk', {
        plan_id: planId,
        business_type: businessType,
        platform,
        duration_months: duration,
        phone: normalizePhone(form.phone),
        name: form.name.trim() || undefined,
        email: form.email.trim() || undefined,
        company: form.company.trim() || undefined,
      });
      const id = response?.order_id || response?.data?.order_id;
      if (!id) throw new Error('The payment request did not return an order number. Please try again.');
      setOrder({
        order_id: id,
        checkout_request_id: response?.checkout_request_id || response?.data?.checkout_request_id || '',
        demo: Boolean(response?.demo || response?.data?.demo),
      });
      setPayStatus('pending');
      setPaymentMessage(
        response?.message || 'We have sent an M-Pesa prompt to your phone. Enter your PIN to complete payment.',
      );
      toast.info('M-Pesa prompt sent — check your phone.');
    } catch (error) {
      setFormError(error.message);
      toast.error(error.message);
    } finally {
      setSubmitting(false);
    }
  };

  const copyKey = async () => {
    try {
      await navigator.clipboard.writeText(licenseKey);
      toast.success('Licence key copied.');
    } catch {
      toast.info('Select the key and copy it manually.');
    }
  };

  const issuedLicense = {
    license_key: licenseKey || 'Issued — view in your dashboard',
    plan_name: selectedPlan?.name || 'ElytePOS licence',
    business_type: businessType,
    platform,
    duration_months: duration,
    amount: total,
    status: 'active',
    machine_id: platform === 'online' ? 'Hosted instance' : null,
  };

  return (
    <div className="checkout-page">
      <div className="container checkout-topbar">
        <Link to="/" className="checkout-back">
          <ArrowLeft size={16} /> Back to website
        </Link>
        <span className="checkout-secure"><Lock size={14} /> Secure M-Pesa checkout</span>
      </div>

      <div className="container checkout-heading">
        <span className="eyebrow">Get started in minutes</span>
        <h1>Buy ElytePOS</h1>
        <p>Four short steps, paid securely with M-Pesa. Your licence is issued as soon as payment confirms.</p>
      </div>

      <div className="container">
        <Stepper current={step} />
      </div>

      <div className="container checkout-grid">
        <div className="checkout-main">
          {/* Step 1 — business type */}
          {step === 1 && (
            <section className="checkout-panel">
              <div className="checkout-panel-head">
                <span className="step-kicker">Step 1 of 4</span>
                <h2>What kind of business are you running?</h2>
                <p>We will preconfigure product categories, reports and workflows for your industry.</p>
              </div>
              <div className="checkout-business-grid">
                {businessTypes.map((type) => (
                  <button
                    key={type.slug || type.name}
                    className={`select-card ${businessType === type.slug ? 'select-card-active' : ''}`}
                    onClick={() => setBusinessType(type.slug)}
                    aria-pressed={businessType === type.slug}
                  >
                    <span className="select-card-check">{businessType === type.slug && <Check size={14} strokeWidth={3} />}</span>
                    <span className="select-icon"><BusinessTypeIcon slug={type.slug} icon={type.icon} size={24} /></span>
                    <strong>{type.shortName || type.name}</strong>
                    <small>{type.description}</small>
                    {type.slug === 'wines-spirits' && <em>Ready-made catalogue included</em>}
                  </button>
                ))}
              </div>
              <div className="checkout-panel-foot">
                <Link to="/" className="btn btn-ghost">Cancel</Link>
                <button className="btn btn-primary" disabled={!canContinue} onClick={() => setStep(2)}>
                  Continue <ArrowRight size={16} />
                </button>
              </div>
            </section>
          )}

          {/* Step 2 — platform */}
          {step === 2 && (
            <section className="checkout-panel">
              <div className="checkout-panel-head">
                <span className="step-kicker">Step 2 of 4</span>
                <h2>Where do you want to run ElytePOS?</h2>
                <p>Your licence is tied to the platform you choose. All three include the full feature set.</p>
              </div>
              <div className="checkout-platform-grid">
                {PLATFORMS.map((item) => (
                  <button
                    key={item.id}
                    className={`select-card select-card-platform ${platform === item.id ? 'select-card-active' : ''}`}
                    onClick={() => setPlatform(item.id)}
                    aria-pressed={platform === item.id}
                  >
                    <span className="select-card-check">{platform === item.id && <Check size={14} strokeWidth={3} />}</span>
                    <span className="select-icon"><PlatformGlyph id={item.id} /></span>
                    <strong>{item.name}</strong>
                    <small>{item.tagline}</small>
                    <ul className="mini-check-list">
                      {item.points.map((point) => (
                        <li key={point}><Check size={13} /> {point}</li>
                      ))}
                    </ul>
                  </button>
                ))}
              </div>
              <div className="checkout-panel-foot">
                <button className="btn btn-ghost" onClick={() => setStep(1)}><ArrowLeft size={16} /> Back</button>
                <button className="btn btn-primary" disabled={!canContinue} onClick={() => setStep(3)}>
                  Continue <ArrowRight size={16} />
                </button>
              </div>
            </section>
          )}

          {/* Step 3 — plan + duration */}
          {step === 3 && (
            <section className="checkout-panel">
              <div className="checkout-panel-head">
                <span className="step-kicker">Step 3 of 4</span>
                <h2>Choose your plan and duration</h2>
                <p>Longer terms are cheaper. The price below updates instantly as you choose.</p>
              </div>

              <div className="duration-toggle compact">
                {DURATIONS.map((option) => (
                  <button
                    key={option.months}
                    className={`duration-option ${duration === option.months ? 'duration-option-active' : ''}`}
                    onClick={() => setDuration(option.months)}
                  >
                    <strong>{option.label}</strong>
                    <span>{option.badge || 'Standard rate'}</span>
                  </button>
                ))}
              </div>

              {plansLoading ? (
                <div className="checkout-loading"><Loader2 className="spin" size={24} /> Loading plans…</div>
              ) : plansError && !plans.length ? (
                <EmptyPlans onRetry={() => setReloadKey((value) => value + 1)} />
              ) : (
                <div className="checkout-plan-list">
                  {plans
                    .slice()
                    .sort((a, b) => (a.monthly_price || 0) - (b.monthly_price || 0))
                    .map((plan) => (
                      <button
                        key={plan.id}
                        className={`plan-option ${String(planId) === String(plan.id) ? 'plan-option-active' : ''}`}
                        onClick={() => setPlanId(plan.id)}
                        aria-pressed={String(planId) === String(plan.id)}
                      >
                        <span className="plan-option-radio">{String(planId) === String(plan.id) && <Check size={13} strokeWidth={3} />}</span>
                        <span className="plan-option-main">
                          <span className="plan-option-title">
                            <strong>{plan.name}</strong>
                            {plan.popular && <em className="popular-tag">Most popular</em>}
                          </span>
                          <small>{plan.description}</small>
                          <span className="plan-option-features">
                            {(plan.features || []).slice(0, 4).map((feature) => (
                              <span key={feature}><Check size={12} /> {feature}</span>
                            ))}
                          </span>
                        </span>
                        <span className="plan-option-price">
                          <strong>{formatKES(priceFor(plan.monthly_price, duration))}</strong>
                          <small>for {duration} month{duration > 1 ? 's' : ''}</small>
                        </span>
                      </button>
                    ))}
                </div>
              )}

              <div className="checkout-panel-foot">
                <button className="btn btn-ghost" onClick={() => setStep(2)}><ArrowLeft size={16} /> Back</button>
                <button className="btn btn-primary" disabled={!canContinue} onClick={() => setStep(4)}>
                  Continue to payment <ArrowRight size={16} />
                </button>
              </div>
            </section>
          )}

          {/* Step 4 — payment */}
          {step === 4 && !order && (
            <section className="checkout-panel">
              <div className="checkout-panel-head">
                <span className="step-kicker">Step 4 of 4</span>
                <h2>Pay securely with M-Pesa</h2>
                <p>We will send an STK push to the phone number below. Approve it with your M-Pesa PIN.</p>
              </div>

              <form className="checkout-form" onSubmit={submitPayment}>
                <div className="form-row">
                  <label className="field">
                    <span>M-Pesa phone number <em className="required">*</em></span>
                    <input
                      type="tel"
                      inputMode="tel"
                      placeholder="0712 345 678"
                      value={form.phone}
                      onChange={updateForm('phone')}
                      autoComplete="tel"
                    />
                    <small>We will send the prompt to this number.</small>
                  </label>
                  <label className="field">
                    <span>Full name</span>
                    <input
                      type="text"
                      placeholder="Jane Wanjiku"
                      value={form.name}
                      onChange={updateForm('name')}
                      autoComplete="name"
                    />
                  </label>
                </div>
                <div className="form-row">
                  <label className="field">
                    <span>Email address</span>
                    <input
                      type="email"
                      placeholder="jane@yourshop.co.ke"
                      value={form.email}
                      onChange={updateForm('email')}
                      autoComplete="email"
                    />
                    <small>Your licence and receipt will be sent here.</small>
                  </label>
                  <label className="field">
                    <span>Company / shop name</span>
                    <input
                      type="text"
                      placeholder="Mavuno Supermarket"
                      value={form.company}
                      onChange={updateForm('company')}
                      autoComplete="organization"
                    />
                  </label>
                </div>

                {formError && (
                  <div className="form-alert"><AlertCircle size={17} /> {formError}</div>
                )}

                <div className="pay-summary">
                  <div><span>Plan</span><strong>{selectedPlan?.name || '—'}</strong></div>
                  <div><span>Duration</span><strong>{duration} month{duration > 1 ? 's' : ''}</strong></div>
                  {discountFor(duration) > 0 && <div><span>Discount</span><strong className="text-emerald">−{Math.round(discountFor(duration) * 100)}%</strong></div>}
                  <div className="pay-summary-total"><span>Total due</span><strong>{formatKES(total)}</strong></div>
                </div>

                <div className="checkout-panel-foot">
                  <button type="button" className="btn btn-ghost" onClick={() => setStep(3)}><ArrowLeft size={16} /> Back</button>
                  <button type="submit" className="btn btn-primary" disabled={submitting}>
                    {submitting ? <Loader2 className="spin" size={17} /> : <Smartphone size={17} />}
                    {submitting ? 'Sending prompt…' : `Pay ${formatKES(total)} with M-Pesa`}
                  </button>
                </div>
              </form>
              <p className="checkout-security-note">
                <ShieldCheck size={15} /> Payments are processed through Safaricom Daraja. ElytePOS never stores your M-Pesa PIN.
              </p>
            </section>
          )}

          {/* Payment in progress */}
          {order && payStatus === 'pending' && (
            <section className="checkout-panel payment-panel">
              <div className="payment-animation">
                <span className="payment-rings"><Smartphone size={30} /></span>
              </div>
              <span className="step-kicker">Waiting for payment</span>
              <h2>Check your phone</h2>
              <p>{paymentMessage}</p>
              <div className="payment-check-card">
                <span><span className="live-dot" /> Checking payment status every 3 seconds</span>
                <small>Order <code>{order.order_id}</code></small>
                {order.checkout_request_id && <small>Request <code>{order.checkout_request_id}</code></small>}
              </div>
              {order.demo && (
                <div className="demo-note">
                  <CheckCircle2 size={16} /> Demo mode is on — payment will confirm automatically in a moment.
                </div>
              )}
              <div className="checkout-panel-foot">
                <button className="btn btn-ghost" onClick={() => { setOrder(null); setPayStatus('pending'); }}>
                  Use different details
                </button>
              </div>
            </section>
          )}

          {/* Payment failed */}
          {order && payStatus === 'failed' && (
            <section className="checkout-panel payment-panel">
              <div className="payment-icon danger"><AlertCircle size={30} /></div>
              <span className="step-kicker">Payment not completed</span>
              <h2>We couldn’t confirm that payment</h2>
              <p>{paymentMessage || 'The M-Pesa request was cancelled or declined. You can try again.'}</p>
              <div className="checkout-panel-foot">
                <button className="btn btn-ghost" onClick={() => { setOrder(null); setPayStatus('pending'); }}>
                  <ArrowLeft size={16} /> Try again
                </button>
                <a href="tel:+254729161741" className="btn btn-outline">Call support</a>
              </div>
            </section>
          )}

          {/* Payment successful */}
          {order && payStatus === 'paid' && (
            <section className="checkout-panel success-panel">
              <div className="payment-icon success"><CheckCircle2 size={32} /></div>
              <span className="step-kicker">Payment confirmed</span>
              <h2>You’re live with ElytePOS!</h2>
              <p>{paymentMessage || 'Your payment has been received and your licence has been issued.'}</p>

              <LicenseCard license={issuedLicense} />

              <div className="success-key">
                <span><KeyRound size={16} /> Your licence key</span>
                <div className="success-key-value">
                  <code>{licenseKey || 'Issued — view in your dashboard'}</code>
                  {licenseKey && (
                    <button onClick={copyKey} className="btn btn-ghost btn-sm"><Copy size={15} /> Copy</button>
                  )}
                </div>
              </div>

              <div className="success-instructions">
                <h3>What to do next</h3>
                {platform === 'online' ? (
                  <>
                    <ol>
                      <li>Open your hosted ElytePOS instance using the link below.</li>
                      <li>Sign in with the login details shown here.</li>
                      <li>Add your products and start taking payments.</li>
                    </ol>
                    <div className="delivery-box">
                      <span className="delivery-title"><Cloud size={16} /> Your hosted login</span>
                      {delivery.hosted ? (
                        <dl className="delivery-list">
                          <div><dt>URL</dt><dd><a href={delivery.hosted.url} target="_blank" rel="noreferrer">{delivery.hosted.url}</a></dd></div>
                          <div><dt>Email</dt><dd><code>{delivery.hosted.email}</code></dd></div>
                          <div><dt>Password</dt><dd><code>{delivery.hosted.password}</code></dd></div>
                        </dl>
                      ) : (
                        <p className="muted">Your login details are available in your client dashboard.</p>
                      )}
                    </div>
                  </>
                ) : (
                  <>
                    <ol>
                      <li>Download the {platform === 'windows' ? 'Windows .exe' : 'Linux'} installer below.</li>
                      <li>Install it and enter the licence key above.</li>
                      <li>Start selling — even offline.</li>
                    </ol>
                    <div className="delivery-box">
                      <span className="delivery-title"><Download size={16} /> Download ElytePOS</span>
                      <div className="delivery-actions">
                        <a className="btn btn-primary btn-sm" href={delivery.download?.windows || '/downloads/ElytePOS-Setup-1.0.0.exe'} download>
                          <Download size={15} /> Windows .exe
                        </a>
                        {delivery.download?.linux && (
                          <a className="btn btn-outline btn-sm" href={delivery.download.linux} download>
                            <Terminal size={15} /> Linux AppImage
                          </a>
                        )}
                      </div>
                    </div>
                  </>
                )}
              </div>

              <div className="success-actions">
                <Link to="/dashboard" className="btn btn-primary"><LayoutDashboard size={17} /> Open dashboard</Link>
                <Link to="/login" className="btn btn-outline">Sign in <ExternalLink size={15} /></Link>
                <a href="tel:+254729161741" className="btn btn-ghost">Need help? Call us</a>
              </div>
              <p className="success-footnote">
                <Download size={14} /> Receipt and setup instructions have been sent to {form.email || 'your email'}.
              </p>
            </section>
          )}
        </div>

        {/* Sticky order summary */}
        <aside className="checkout-summary">
          <div className="summary-card">
            <h3>Order summary</h3>
            <div className="summary-row"><span>Business</span><strong>{selectedBusiness?.shortName || selectedBusiness?.name || 'Not selected'}</strong></div>
            <div className="summary-row"><span>Platform</span><strong>{selectedPlatform?.short || 'Not selected'}</strong></div>
            <div className="summary-row"><span>Plan</span><strong>{selectedPlan?.name || 'Not selected'}</strong></div>
            <div className="summary-row"><span>Duration</span><strong>{duration} month{duration > 1 ? 's' : ''}</strong></div>
            <div className="summary-row"><span>Monthly rate</span><strong>{formatKES(selectedPlan?.monthly_price || 0)}</strong></div>
            {discountFor(duration) > 0 && (
              <div className="summary-row"><span>Term discount</span><strong className="text-emerald">−{Math.round(discountFor(duration) * 100)}%</strong></div>
            )}
            <div className="summary-total"><span>Total</span><strong>{formatKES(total)}</strong></div>
            {planId ? (
              <StatusBadge status={payStatus === 'paid' ? 'paid' : 'pending'} />
            ) : (
              <p className="summary-hint">Choose a plan to see your final price.</p>
            )}
          </div>
          <div className="summary-help">
            <ShieldCheck size={18} />
            <span><strong>Need a hand?</strong><small>Call or WhatsApp 0729161741 and we’ll guide you through setup.</small></span>
          </div>
          <div className="summary-trust">
            <span><Check size={14} /> Instant licence</span>
            <span><Check size={14} /> No setup fees</span>
            <span><Check size={14} /> Local support</span>
          </div>
        </aside>
      </div>
    </div>
  );
}
