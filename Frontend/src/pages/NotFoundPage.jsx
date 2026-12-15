
import React from 'react';
import { Link } from 'react-router-dom';
import { Home, ArrowLeft, SearchX } from 'lucide-react';

export default function NotFoundPage() {
  return (
    <div className="min-h-screen bg-[#FAF8FC] flex items-center justify-center px-6">
      <div className="max-w-lg w-full text-center">

        <div className="mx-auto mb-7 w-20 h-20 rounded-3xl bg-[#EEE7F8] flex items-center justify-center">
          <SearchX className="w-10 h-10 text-[#756291]" />
        </div>

        <p className="text-sm font-semibold tracking-[0.25em] text-[#907DAA] mb-4">
          BA IKOLOGY
        </p>

        <h1 className="text-8xl font-bold text-[#756291] mb-4">
          404
        </h1>

        <h2 className="text-2xl font-semibold text-[#30283A] mb-3">
          Oops! Page not found
        </h2>

        <p className="text-[#817889] leading-relaxed mb-8">
          Looks like this page has wandered off.
          Don't worry, let's help you find your way back.
        </p>

        <div className="flex flex-col sm:flex-row gap-3 justify-center">
          <Link
            to="/"
            className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-[#756291] text-white font-medium hover:bg-[#64517F] transition"
          >
            <Home size={18} />
            Back to Home
          </Link>

          <button
            onClick={() => window.history.back()}
            className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl border border-[#DED5E9] text-[#756291] font-medium hover:bg-[#F0EBF6] transition"
          >
            <ArrowLeft size={18} />
            Go Back
          </button>
        </div>

      </div>
    </div>
  );
}
