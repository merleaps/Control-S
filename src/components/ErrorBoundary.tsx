import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface State {
  hasError: boolean;
  message: string;
  isQuota: boolean;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '', isQuota: false };
  }

  static getDerivedStateFromError(error: Error): State {
    let readable = error.message || 'Ocorreu um erro inesperado ao comunicar com o banco de dados.';
    let isQuota = false;
    try {
      const parsed = JSON.parse(error.message) as { error?: string };
      if (parsed?.error) {
        readable = parsed.error;
      }
    } catch {
      // Plain error message
    }
    if (readable.toLowerCase().includes('quota exceeded')) {
      isQuota = true;
    }
    return { hasError: true, message: readable, isQuota };
  }

  componentDidCatch(error: Error) {
    console.error('Feira do Rolo ErrorBoundary:', error);
  }

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="min-h-screen bg-[#F7F8FA] flex items-center justify-center p-6">
        <div className="max-w-lg w-full bg-white border border-[#DFE4EA] rounded-xl p-8">
          <div className="flex items-center gap-3 text-[#C25B3A] mb-4">
            <AlertTriangle className="w-6 h-6 shrink-0" />
            <h2 className="font-display text-xl font-bold text-[#142333]">
              {this.state.isQuota ? 'Limite diário de uso atingido' : 'Não foi possível concluir a operação'}
            </h2>
          </div>
          <p className="text-sm text-[#526273] leading-relaxed mb-6">
            {this.state.isQuota
              ? 'O banco de dados atingiu a cota gratuita diária do Firestore. A cota é renovada automaticamente à meia-noite (horário do Pacífico).'
              : this.state.message}
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#1A3147] hover:bg-[#122334] rounded-lg transition-colors whitespace-nowrap"
          >
            <RotateCcw className="w-4 h-4" />
            Recarregar página
          </button>
        </div>
      </div>
    );
  }
}
