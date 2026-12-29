import React, { useState } from 'react';
import {
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
} from 'firebase/auth';
import { useApp } from '../context/AppContext';
import { auth } from '../lib/firebase';
import { CREATOR_FACEBOOK_URL } from '../lib/socialLinks';

interface StartPortalViewProps {
  onEnterAsGuest: () => void;
  onEnterAfterLogin: () => void;
  onOpenSupport?: () => void;
}

const LOGIN_ARTWORK_SRC = './assets/aistudio/1797963208885_d2c38fd1.jpg';
const WHATSAPP_URL =
  'https://wa.me/?text=Dillocrocodillo%20-%20Oficjalny%20Portal%20Spolecznosciowo-Edukacyjny%20i%20Informacyjny';
const X_URL =
  'https://x.com/intent/tweet?text=Dillocrocodillo%20-%20Oficjalny%20Portal%20Spolecznosciowo-Edukacyjny%20i%20Informacyjny';

export const StartPortalView: React.FC<StartPortalViewProps> = ({
  onEnterAsGuest,
  onEnterAfterLogin,
}) => {
  const { user, signInWithGoogle, signInWithFacebook, signInWithApple, pushToast } = useApp();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [emailFocused, setEmailFocused] = useState(false);
  const [passwordFocused, setPasswordFocused] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);

  const handleGoogleSignIn = async () => {
    if (busy) return;
    if (user) {
      onEnterAfterLogin();
      return;
    }
    setBusy(true);
    try {
      const ok = await signInWithGoogle();
      if (ok) {
        onEnterAfterLogin();
      }
    } finally {
      setBusy(false);
    }
  };

  const handleLogin = async () => {
    if (busy) return;
    if (user) {
      onEnterAfterLogin();
      return;
    }

    const trimmedEmail = email.trim();
    if (trimmedEmail && password) {
      setBusy(true);
      try {
        await signInWithEmailAndPassword(auth, trimmedEmail, password);
        pushToast('Zalogowano pomyślnie', 'Witaj w portalu Dillocrocodillo.', 'success');
        onEnterAfterLogin();
      } catch (err) {
        const code = (err as { code?: string })?.code || '';
        if (code === 'auth/operation-not-allowed') {
          pushToast(
            'Logowanie E-mail / Hasło wyłączone',
            'Włącz metodę E-mail/Hasło w konsoli Firebase lub użyj przycisku Google (G).',
            'warning'
          );
        } else {
          pushToast(
            'Nie udało się zalogować',
            'Sprawdź poprawność e-maila i hasła lub zaloguj się przez Google (G).',
            'error'
          );
        }
      } finally {
        setBusy(false);
      }
      return;
    }

    await handleGoogleSignIn();
  };

  const handleForgotPassword = async () => {
    if (busy) return;
    const trimmedEmail = email.trim();
    if (!trimmedEmail || !trimmedEmail.includes('@')) {
      pushToast(
        'Reset hasła',
        'Wpisz swój adres e-mail w polu logowania, aby wysłać link resetujący.',
        'info'
      );
      return;
    }
    setBusy(true);
    try {
      await sendPasswordResetEmail(auth, trimmedEmail);
      pushToast(
        'Wysłano link resetujący',
        `Sprawdź skrzynkę ${trimmedEmail}, aby ustawić nowe hasło.`,
        'success'
      );
    } catch (err) {
      const code = (err as { code?: string })?.code || '';
      if (code === 'auth/operation-not-allowed') {
        pushToast(
          'Reset hasła niedostępny',
          'Metoda E-mail/Hasło nie jest włączona w konsoli Firebase. Użyj logowania Google (G).',
          'warning'
        );
      } else {
        pushToast(
          'Błąd resetu hasła',
          'Nie udało się wysłać wiadomości resetującej dla podanego adresu.',
          'error'
        );
      }
    } finally {
      setBusy(false);
    }
  };

  const handleRegister = async () => {
    if (busy) return;
    if (user) {
      onEnterAfterLogin();
      return;
    }
    const trimmedEmail = email.trim();
    if (trimmedEmail && password) {
      if (password.length < 6) {
        pushToast('Za krótkie hasło', 'Hasło musi mieć co najmniej 6 znaków.', 'warning');
        return;
      }
      setBusy(true);
      try {
        await createUserWithEmailAndPassword(auth, trimmedEmail, password);
        pushToast('Konto utworzone', 'Witaj w społeczności Dillocrocodillo.', 'success');
        onEnterAfterLogin();
      } catch (err) {
        const code = (err as { code?: string })?.code || '';
        if (code === 'auth/operation-not-allowed') {
          pushToast(
            'Rejestracja E-mail / Hasło wyłączona',
            'Włącz metodę E-mail/Hasło w konsoli Firebase lub użyj przycisku Google (G).',
            'warning'
          );
        } else if (code === 'auth/email-already-in-use') {
          pushToast('Konto już istnieje', 'Użyj przycisku „Zaloguj się”.', 'info');
        } else {
          pushToast(
            'Błąd rejestracji',
            'Nie udało się utworzyć konta. Sprawdź adres e-mail i hasło.',
            'error'
          );
        }
      } finally {
        setBusy(false);
      }
      return;
    }

    await handleGoogleSignIn();
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void handleLogin();
  };

  const showEmailOverlay = emailFocused || email.length > 0;
  const showPasswordOverlay = passwordFocused || password.length > 0;

  return (
    <div className="relative min-h-screen w-full overflow-hidden bg-[#070c08] flex items-center justify-center">
      {/* Subtle blurred ambient backdrop so portrait artwork fits cleanly on landscape screens without cropping */}
      <img
        src={LOGIN_ARTWORK_SRC}
        alt=""
        aria-hidden="true"
        className="absolute inset-0 w-full h-full object-cover object-center blur-2xl scale-110 opacity-45 pointer-events-none select-none"
      />

      {/* Exact 800×1221 artwork stage with pixel-aligned interactive hotspots */}
      <form
        onSubmit={handleFormSubmit}
        noValidate
        style={{ aspectRatio: '800 / 1221' }}
        className="relative z-10 w-full max-w-[min(100vw,calc(100vh*800/1221))] max-h-screen"
      >
        <img
          src={LOGIN_ARTWORK_SRC}
          alt="Dillocrocodillo — Oficjalny Portal Społecznościowo-Edukacyjny i Informacyjny — Logowanie"
          draggable={false}
          className="block w-full h-full select-none pointer-events-none"
        />

        {/* 1. E-mail lub login użytkownika input */}
        <input
          type="email"
          name="email"
          autoComplete="username"
          aria-label="E-mail lub login użytkownika"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          onFocus={() => setEmailFocused(true)}
          onBlur={() => setEmailFocused(false)}
          style={{
            left: '25.4%',
            top: '47.65%',
            width: '57.6%',
            height: '4.45%',
            backgroundColor: showEmailOverlay ? '#1c1d18' : 'transparent',
          }}
          className={`absolute rounded-md px-1.5 text-[clamp(11px,2.2cqw,16px)] sm:text-sm text-[#F5EFE0] focus:outline-none ${
            showEmailOverlay ? 'placeholder:text-[#7E8275]' : 'text-transparent caret-[#DFB85B]'
          }`}
        />

        {/* 2. Hasło input */}
        <input
          type={showPassword ? 'text' : 'password'}
          name="password"
          autoComplete="current-password"
          aria-label="Hasło"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          onFocus={() => setPasswordFocused(true)}
          onBlur={() => setPasswordFocused(false)}
          style={{
            left: '25.4%',
            top: '57.35%',
            width: '50.8%',
            height: '4.4%',
            backgroundColor: showPasswordOverlay ? '#1b1d18' : 'transparent',
          }}
          className={`absolute rounded-md px-1.5 text-[clamp(11px,2.2cqw,16px)] sm:text-sm text-[#F5EFE0] focus:outline-none ${
            showPasswordOverlay ? '' : 'text-transparent caret-[#DFB85B]'
          }`}
        />

        {/* 2b. Eye icon toggle (show/hide password) */}
        <button
          type="button"
          aria-label={showPassword ? 'Ukryj hasło' : 'Pokaż hasło'}
          aria-pressed={showPassword}
          onClick={() => setShowPassword((prev) => !prev)}
          style={{ left: '76.8%', top: '57.3%', width: '6.8%', height: '4.5%' }}
          className="absolute rounded-md bg-transparent hover:bg-white/[0.06] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DFB85B]/80 cursor-pointer"
        />

        {/* 3. Zapomniałeś hasła? */}
        <button
          type="button"
          disabled={busy}
          aria-label="Zapomniałeś hasła?"
          onClick={() => void handleForgotPassword()}
          style={{ left: '58.6%', top: '62.6%', width: '25.4%', height: '2.9%' }}
          className="absolute rounded bg-transparent hover:bg-white/[0.05] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DFB85B]/80 disabled:cursor-wait cursor-pointer"
        />

        {/* 4. Zaloguj się */}
        <button
          type="submit"
          disabled={busy}
          aria-label="Zaloguj się"
          style={{ left: '18.4%', top: '67.1%', width: '66.0%', height: '5.0%' }}
          className="absolute rounded-lg bg-transparent hover:bg-white/[0.08] active:bg-black/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80 disabled:cursor-wait cursor-pointer transition-colors"
        />

        {/* 5. Wejdź jako gość / tymczasowy */}
        <button
          type="button"
          disabled={busy}
          aria-label="Wejdź jako gość / tymczasowy"
          onClick={onEnterAsGuest}
          style={{ left: '18.4%', top: '73.7%', width: '66.0%', height: '4.9%' }}
          className="absolute rounded-lg bg-transparent hover:bg-white/[0.07] active:bg-black/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DFB85B]/80 cursor-pointer transition-colors"
        />

        {/* 6a. Facebook — logowanie Firebase (wymaga włączenia dostawcy w konsoli) */}
        <button
          type="button"
          disabled={busy}
          aria-label="Zaloguj przez Facebook"
          onClick={() => void signInWithFacebook().then((ok) => ok && onEnterAfterLogin())}
          style={{ left: '18.4%', top: '84.8%', width: '15.0%', height: '5.0%' }}
          className="absolute rounded-lg bg-transparent hover:bg-white/[0.07] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DFB85B]/80 transition-colors cursor-pointer"
        />

        {/* 6b. Google (G) */}
        <button
          type="button"
          disabled={busy}
          aria-label="Zaloguj przez Google"
          onClick={() => void handleGoogleSignIn()}
          style={{ left: '35.4%', top: '84.8%', width: '15.0%', height: '5.0%' }}
          className="absolute rounded-lg bg-transparent hover:bg-white/[0.07] active:bg-black/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DFB85B]/80 disabled:cursor-wait cursor-pointer transition-colors"
        />

        {/* 6c. WhatsApp */}
        <a
          href={WHATSAPP_URL}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="WhatsApp"
          style={{ left: '52.4%', top: '84.8%', width: '15.2%', height: '5.0%' }}
          className="absolute rounded-lg bg-transparent hover:bg-white/[0.07] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DFB85B]/80 transition-colors"
        />

        {/* 6d. X (Twitter) */}
        <a
          href={X_URL}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="X"
          style={{ left: '69.6%', top: '84.8%', width: '15.0%', height: '5.0%' }}
          className="absolute rounded-lg bg-transparent hover:bg-white/[0.07] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DFB85B]/80 transition-colors"
        />

        {/* 7. Zarejestruj się */}
        <button
          type="button"
          disabled={busy}
          aria-label="Zarejestruj się"
          onClick={() => void handleRegister()}
          style={{ left: '52.2%', top: '91.6%', width: '19.4%', height: '2.9%' }}
          className="absolute rounded bg-transparent hover:bg-white/[0.05] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DFB85B]/80 disabled:cursor-wait cursor-pointer"
        />
      </form>

      {/* Apple + status dostawców Firebase */}
      <div className="fixed bottom-3 inset-x-0 z-20 flex flex-col items-center gap-1.5 px-4">
        <button
          type="button"
          disabled={busy}
          onClick={() => void signInWithApple().then((ok) => ok && onEnterAfterLogin())}
          className="px-4 py-2 text-xs font-semibold rounded-lg bg-black/80 border border-[#4D422B] text-[#F5EFE0] hover:border-[#DFB85B] cursor-pointer"
        >
          Zaloguj przez Apple
        </button>
        <p className="text-[10px] text-[#B4AA8C] bg-black/60 rounded px-2 py-1 text-center">
          Logowanie: gość, e-mail, Google. Facebook i Apple są podpięte w kodzie i wymagają
          włączenia dostawców w konsoli Firebase przez administratora.
        </p>
      </div>
    </div>
  );
};
