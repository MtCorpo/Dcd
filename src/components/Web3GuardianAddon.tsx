import React, { useState } from 'react';
import {
  CheckCircle2,
  Coins,
  KeyRound,
  Lock,
  ShieldCheck,
  Unlock,
  Vote,
  Wallet,
} from 'lucide-react';
import { useApp } from '../context/AppContext';

export const Web3GuardianAddon: React.FC = () => {
  const {
    web3Session,
    connectEip1193Wallet,
    connectWalletConnectOrPasskey,
    disconnectWeb3Wallet,
    myPhygitalCards,
    myGuardianPassports,
    daoProposals,
    voteDaoProposal,
    user,
  } = useApp();

  const [aaIdentifier, setAaIdentifier] = useState(user?.email || '');
  const [connecting, setConnecting] = useState(false);

  const hasTokenGate =
    web3Session.hasTokenGatePass || myPhygitalCards.length > 0 || myGuardianPassports.length > 0;

  const hasEip1193Provider =
    typeof window !== 'undefined' && Boolean((window as unknown as { ethereum?: unknown }).ethereum);

  return (
    <div className="space-y-6">
      {/* Header & Non-Blocking Connection Cards */}
      <div className="bg-[#15120C] border border-[#332C1D] rounded-2xl p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#332C1D] pb-4">
          <div className="space-y-1">
            <p className="font-mono text-[11px] uppercase tracking-[0.08em] text-[#D4AF37]">
              // WEB3 ADD-ON · NON-BLOCKING ACCOUNT ABSTRACTION · $DCD MEMCOIN
            </p>
            <h2 className="text-xl font-semibold text-[#F5EFE0]">
              Portfel Web3, Tokenizacja Antyczności i Memcoin $DCD
            </h2>
            <p className="text-xs text-[#B4AA8C] max-w-2xl leading-relaxed">
              Opcjonalny moduł Web3 działa niezależnie od zakupów tradycyjnych. Połącz MetaMask / Phantom /
              Coinbase / Ledger lub utwórz natychmiastowe konto bezkryptowalutowe Passkey / E-mail AA, aby
              odbierać tokeny $DCD przypisane do gadów DilloCrocodillo i głosować w DAO Conservation.
            </p>
          </div>

          <div className="bg-[#0F0D09] border border-[#332C1D] rounded-xl px-4 py-3 text-right tabular-nums shrink-0">
            <div className="inline-flex items-center gap-1.5 text-[11px] font-mono text-[#E4CA86]">
              <Coins className="w-3.5 h-3.5 text-[#D4AF37]" />
              <span>SALDO POWITALNE $DCD</span>
            </div>
            <div className="font-mono text-2xl font-bold text-[#DFB85B] mt-0.5">
              {web3Session.dcdMemcoinBalance} $DCD
            </div>
            <div className="text-[11px] text-[#9A8F73]">Wartość wsparcia ochrony gadów</div>
          </div>
        </div>

        {/* Active Session or Connect Buttons */}
        {web3Session.connected ? (
          <div className="p-4 rounded-xl bg-[#161B14] border border-[#10B981]/50 flex flex-wrap items-center justify-between gap-4 text-xs">
            <div className="space-y-1">
              <div className="inline-flex items-center gap-2 text-[#10B981] font-semibold">
                <CheckCircle2 className="w-4 h-4" />
                <span>Połączono: {web3Session.providerLabel}</span>
              </div>
              <div className="font-mono text-[#F5EFE0] break-all">{web3Session.address}</div>
            </div>
            <button
              type="button"
              onClick={disconnectWeb3Wallet}
              className="px-3.5 py-2 rounded-lg border border-[#4D422B] text-[#D6CAA8] hover:text-[#F5EFE0] cursor-pointer"
            >
              Rozłącz sesję Web3
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
            <div className="p-4 rounded-xl bg-[#0F0D09] border border-[#332C1D] space-y-3 flex flex-col justify-between">
              <div className="space-y-1">
                <div className="inline-flex items-center gap-1.5 font-semibold text-[#F5EFE0]">
                  <Wallet className="w-4 h-4 text-[#D4AF37]" />
                  <span>Portfel Przeglądarki (EIP-1193)</span>
                </div>
                <p className="text-[#9A8F73] leading-relaxed">
                  MetaMask, Phantom EVM, Coinbase Wallet, Trust lub Ledger.
                </p>
              </div>
              <button
                type="button"
                disabled={connecting}
                onClick={async () => {
                  setConnecting(true);
                  try {
                    await connectEip1193Wallet('MetaMask / EIP-1193');
                  } finally {
                    setConnecting(false);
                  }
                }}
                className="w-full py-2 font-semibold rounded-lg bg-[#DFB85B] text-[#0B0A07] hover:bg-[#ECC972] cursor-pointer"
              >
                {hasEip1193Provider ? 'Połącz portfel EIP-1193' : 'Sprawdź portfel wtyczki'}
              </button>
            </div>

            <div className="p-4 rounded-xl bg-[#0F0D09] border border-[#332C1D] space-y-3 flex flex-col justify-between">
              <div className="space-y-1">
                <div className="inline-flex items-center gap-1.5 font-semibold text-[#F5EFE0]">
                  <ShieldCheck className="w-4 h-4 text-[#10B981]" />
                  <span>WalletConnect v2 Bridge</span>
                </div>
                <p className="text-[#9A8F73] leading-relaxed">
                  Szybkie parowanie mobilne dla aplikacji Trust, Rainbow i Ledger Live.
                </p>
              </div>
              <button
                type="button"
                disabled={connecting}
                onClick={async () => {
                  setConnecting(true);
                  try {
                    await connectWalletConnectOrPasskey('walletconnect_v2', 'mobile-bridge');
                  } finally {
                    setConnecting(false);
                  }
                }}
                className="w-full py-2 font-semibold rounded-lg bg-[#1F251B] border border-[#4D422B] text-[#F5EFE0] hover:border-[#10B981] cursor-pointer"
              >
                Sparuj przez WalletConnect v2
              </button>
            </div>

            <div className="p-4 rounded-xl bg-[#0F0D09] border border-[#332C1D] space-y-3 flex flex-col justify-between">
              <div className="space-y-1">
                <div className="inline-flex items-center gap-1.5 font-semibold text-[#F5EFE0]">
                  <KeyRound className="w-4 h-4 text-[#DFB85B]" />
                  <span>Passkey / E-mail AA (Bez krypto)</span>
                </div>
                <input
                  type="text"
                  value={aaIdentifier}
                  onChange={(e) => setAaIdentifier(e.target.value)}
                  placeholder="E-mail lub alias Passkey"
                  className="w-full mt-1 px-2.5 py-1.5 text-xs bg-[#15120C] border border-[#332C1D] rounded text-[#F5EFE0]"
                />
              </div>
              <button
                type="button"
                disabled={connecting}
                onClick={async () => {
                  setConnecting(true);
                  try {
                    await connectWalletConnectOrPasskey('passkey_aa', aaIdentifier);
                  } finally {
                    setConnecting(false);
                  }
                }}
                className="w-full py-2 font-semibold rounded-lg bg-[#1F251B] border border-[#4D422B] text-[#DFB85B] hover:border-[#DFB85B] cursor-pointer"
              >
                Aktywuj Smart Account AA
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Token-Gating Status */}
      <div className="bg-[#15120C] border border-[#332C1D] rounded-2xl p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex items-center gap-2">
            {hasTokenGate ? (
              <Unlock className="w-5 h-5 text-[#10B981]" />
            ) : (
              <Lock className="w-5 h-5 text-amber-400" />
            )}
            <h3 className="text-base font-semibold text-[#F5EFE0]">
              Token-Gating: Strefa VIP Drops &amp; Zamknięte Kamery ZOO
            </h3>
          </div>
          <span
            className={`px-2.5 py-1 rounded text-[11px] font-mono font-semibold ${
              hasTokenGate
                ? 'bg-[#10B981]/15 border border-[#10B981]/50 text-[#10B981]'
                : 'bg-amber-950/40 border border-amber-500/40 text-amber-300'
            }`}
          >
            {hasTokenGate ? 'DOSTĘP VIP ODBLOKOWANY' : 'WYMAGANY PASZPORT NFC LUB OPIEKUN'}
          </span>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
          <div className="p-4 rounded-xl bg-[#0F0D09] border border-[#332C1D] space-y-1.5">
            <p className="font-semibold text-[#E4CA86]">1. Zamknięte dropy Manufaktury DCD</p>
            <p className="text-[#9A8F73] leading-relaxed">
              {hasTokenGate
                ? 'Masz wczesny dostęp do krótkich serii undergran tactical (konopie EU + certyfikat blockchain).'
                : 'Aktywuj kartę Phygital NFC lub zostań Opiekunem Cyfrowym, aby odblokować wczesne rezerwacje.'}
            </p>
          </div>
          <div className="p-4 rounded-xl bg-[#0F0D09] border border-[#332C1D] space-y-1.5">
            <p className="font-semibold text-[#E4CA86]">2. Transmisje i raporty karmienia ZOO</p>
            <p className="text-[#9A8F73] leading-relaxed">
              {hasTokenGate
                ? 'Odblokowano pełne komunikaty z karmienia, parametry witalności oraz priorytet kwalifikacji na ekspedycje.'
                : 'Posiadacze paszportów DPP i kart Opiekuna uzyskują prywatny podgląd raportów opiekunów.'}
            </p>
          </div>
        </div>
      </div>

      {/* DAO Conservation Quarterly Voting */}
      <div className="bg-[#15120C] border border-[#332C1D] rounded-2xl p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#332C1D] pb-3">
          <div>
            <p className="font-mono text-[11px] text-[#10B981] uppercase tracking-[0.08em]">
              // DAO CONSERVATION · GŁOSOWANIE KWARTALNE
            </p>
            <h3 className="text-lg font-semibold text-[#F5EFE0]">
              Decyduj, które ogrody ZOO i rezerwaty otrzymają granty z puli DCD
            </h3>
          </div>
          <span className="text-xs font-mono text-[#9A8F73] tabular-nums">
            {daoProposals.length} aktywnych wniosków
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {daoProposals.map((prop) => (
            <article
              key={prop.id}
              className="bg-[#0F0D09] border border-[#332C1D] rounded-xl p-4 flex flex-col justify-between space-y-4 text-xs"
            >
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2 font-mono text-[11px] text-[#E4CA86]">
                  <span>{prop.quarterLabel}</span>
                  <span className="tabular-nums text-[#D4AF37]">{prop.budgetPln.toLocaleString('pl-PL')} PLN</span>
                </div>
                <h4 className="text-sm font-semibold text-[#F5EFE0] leading-snug">{prop.title}</h4>
                <p className="text-[#9A8F73]">{prop.institutionName}</p>
              </div>
              <div className="pt-3 border-t border-[#332C1D] flex items-center justify-between gap-2">
                <span className="font-mono text-[#10B981] font-semibold tabular-nums">
                  {prop.votesCount} głosów
                </span>
                <button
                  type="button"
                  onClick={() => void voteDaoProposal(prop)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#DFB85B] text-[#0B0A07] font-semibold hover:bg-[#ECC972] cursor-pointer"
                >
                  <Vote className="w-3.5 h-3.5" />
                  Zagłosuj
                </button>
              </div>
            </article>
          ))}
        </div>
      </div>
    </div>
  );
};
