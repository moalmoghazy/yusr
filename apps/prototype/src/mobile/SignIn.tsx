import { toE164 } from '@yusr/core';
import { phoneSchema } from '@yusr/core/schemas';
import { useEffect, useState } from 'react';
import { useT } from '../app/i18n';
import { setProtoSession } from '../app/proto-session';
import { ScriptMark } from '../ui/brand';
import { FlowStrokes } from './motion';
import { Icon } from '../ui/icons';

type Problem = 'phoneRequired' | 'phoneUnknown' | 'OTP_INVALID';

/**
 * The way into the app, as on the website: the mobile number, then the 6-digit code sent to it (and the name
 * to greet them by on a first sign-in). No password. The prototype sends no message: like the demo site, it
 * shows the code.
 */
export function SignInScreen() {
  const { t, f } = useT();
  const [step, setStep] = useState<{ phone: string; code: string } | null>(null);
  const [phone, setPhone] = useState('');
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [problem, setProblem] = useState<Problem | null>(null);
  const [wait, setWait] = useState(0);

  useEffect(() => {
    if (wait <= 0) return;
    const timer = window.setTimeout(() => setWait(wait - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [wait]);

  const send = (raw: string) => {
    if (raw.trim() === '') return setProblem('phoneRequired');
    const e164 = toE164(raw, 'EG');
    if (!e164 || !phoneSchema.safeParse(e164).success) return setProblem('phoneUnknown');
    setProblem(null);
    setCode('');
    setStep({ phone: e164, code: String(Math.floor(100000 + Math.random() * 900000)) });
    setWait(60);
  };

  const verify = () => {
    if (!step) return;
    if (code !== step.code) return setProblem('OTP_INVALID');
    setProtoSession({ phone: step.phone, name: name.trim() || null, skipped: false });
  };

  return (
    <div className="m-signin">
      <div className="m-signin-hero">
        <span className="m-aurora" aria-hidden>
          <i />
          <i />
          <i />
        </span>
        <FlowStrokes />
        <span className="m-splash-logo">
          <ScriptMark height={70} ink="currentColor" />
        </span>
      </div>
      <form
        className="m-signin-sheet"
        onSubmit={(event) => {
          event.preventDefault();
          if (step) verify();
          else send(phone);
        }}
      >
        <div>
          <h1>{t('mobile.signIn.title')}</h1>
          <p className="m-hint">{t('mobile.signIn.body')}</p>
        </div>
        {!step ? (
          <>
            <label className="m-field">
              <span>{t('auth.phone')}</span>
              <input
                value={phone}
                onChange={(event) => setPhone(event.target.value)}
                type="tel"
                inputMode="tel"
                dir="ltr"
                placeholder="01xxxxxxxxx"
                autoComplete="tel"
              />
            </label>
            <button type="submit" className="m-signin-btn">
              <Icon name="send" size={18} /> {t('auth.sendCode')}
            </button>
          </>
        ) : (
          <>
            <p className="m-hint">
              {t('auth.codeSent', { phone: '' })}
              <bdi dir="ltr" className="mono">
                {step.phone}
              </bdi>
            </p>
            <p className="m-signin-demo" role="note">
              {t('auth.demoCode')}{' '}
              <bdi dir="ltr" className="mono">
                {step.code}
              </bdi>
            </p>
            <label className="m-field">
              <span>{t('auth.code')}</span>
              <input
                value={code}
                onChange={(event) => {
                  setCode(event.target.value.replace(/\D/g, '').slice(0, 6));
                  setProblem(null);
                }}
                inputMode="numeric"
                autoComplete="one-time-code"
                dir="ltr"
                className="m-signin-code mono"
              />
            </label>
            <label className="m-field">
              <span>{t('account.name')}</span>
              <input value={name} onChange={(event) => setName(event.target.value)} autoComplete="name" maxLength={80} />
              <small>{t('account.nameHint')}</small>
            </label>
            <button type="submit" className="m-signin-btn" disabled={code.length !== 6}>
              <Icon name="lock" size={18} /> {t('auth.verify')}
            </button>
            <div className="m-signin-links">
              <button
                type="button"
                onClick={() => {
                  setStep(null);
                  setProblem(null);
                }}
              >
                {t('auth.changePhone')}
              </button>
              <button type="button" disabled={wait > 0} onClick={() => send(step.phone)}>
                {wait > 0 ? t('auth.resendIn', { seconds: f.number(wait) }) : t('auth.sendCode')}
              </button>
            </div>
          </>
        )}
        {problem && (
          <p className="m-signin-error" role="alert">
            <Icon name="alert" size={17} />
            {problem === 'OTP_INVALID' ? t('errors.OTP_INVALID') : t(`auth.${problem}`)}
          </p>
        )}
        <button type="button" className="m-signin-skip" onClick={() => setProtoSession({ phone: null, name: null, skipped: true })}>
          {t('mobile.signIn.skip')}
        </button>
      </form>
    </div>
  );
}
