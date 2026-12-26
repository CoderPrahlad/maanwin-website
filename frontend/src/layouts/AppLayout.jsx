
import { useWalletSync } from '../store/walletStore';
import { Outlet, useLocation } from 'react-router-dom';
import BottomNav from '../components/BottomNav.jsx';
import { useLayoutEffect } from 'react';

export default function AppLayout({ hideNav = false }) {
  useWalletSync();

  const { pathname, search } = useLocation();
  const rewardPage = (pathname==='/'&&new URLSearchParams(search).get('view')==='notice') || pathname === '/activity' && ['daily','wheel'].includes(new URLSearchParams(search).get('view'));

  const paymentPage=pathname==='/wallet'||(pathname==='/account'&&new URLSearchParams(search).get('view')==='Withdraw');
  const fullScreenGame = /^\/game\/(wingo|k3|trx|moto|5d)\/?$/.test(pathname);
  const home = pathname === '/' || pathname === '/promo' || pathname.startsWith('/games/');

  useLayoutEffect(() => {
    window.scrollTo({top:0,left:0,behavior:'instant'});
  }, [pathname, rewardPage]);

  return (
    <div className={home ? "club-shell mx-auto min-h-screen min-h-dvh w-full max-w-[400px] bg-bg" : "mx-auto min-h-screen min-h-dvh w-full max-w-[400px] bg-bg shadow-2xl"}>
      <main className={hideNav || paymentPage || rewardPage || fullScreenGame ? '' : 'pb-[calc(90px+env(safe-area-inset-bottom))]'}>
        <Outlet />
      </main>

      {!hideNav && !paymentPage && !rewardPage && !fullScreenGame && <BottomNav />}
    </div>
  );
}
