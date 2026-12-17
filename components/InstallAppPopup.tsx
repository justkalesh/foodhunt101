import React from 'react';
import { Download, EllipsisVertical, Share, SquarePlus } from 'lucide-react';
import Modal from './ui/Modal';
import { useInstallPrompt } from '../hooks/useInstallPrompt';

/** Asks people to install the app on their first visit, and again 7 days after "Maybe later" */
const InstallAppPopup: React.FC = () => {
  const { way, isIOS, install, dismiss } = useInstallPrompt();
  if (!way) return null;

  return (
    <Modal title="Install Food-Hunt" onClose={dismiss}>
      <div className="getapp">
        <img src="/icon-192x192.png" alt="" width={84} height={84} />
        <p>It opens faster, works offline, and sits next to your other apps.</p>
      </div>
      {way === 'button' && <button className="btn wide" onClick={install}><Download aria-hidden="true" />Install</button>}
      {way === 'ios' && (
        <ol className="steps">
          <li><span>Tap <Share aria-hidden="true" /> <b>Share</b> in your browser’s toolbar. If you don’t see it, tap <b>•••</b> first.</span></li>
          <li><span>Scroll down and tap <SquarePlus aria-hidden="true" /> <b>Add to Home Screen</b></span></li>
          <li><span>Tap <b>Add</b></span></li>
        </ol>
      )}
      {way === 'android' && (
        <ol className="steps">
          <li><span>Tap the <EllipsisVertical aria-hidden="true" /> <b>menu</b> in your browser</span></li>
          <li><span>Tap <b>Install app</b> or <b>Add to Home screen</b></span></li>
          <li><span>Tap <b>Install</b> or <b>Add</b></span></li>
        </ol>
      )}
      {way === 'open' && (
        <ol className="steps">
          <li><span>Tap the <b>•••</b> menu in the corner of this screen</span></li>
          <li><span>Choose <b>Open in {isIOS ? 'Safari' : 'Chrome'}</b> or <b>Open in browser</b></span></li>
          <li><span>We’ll show you how to install it there</span></li>
        </ol>
      )}
      <button className="btn line wide" onClick={dismiss}>Maybe later</button>
    </Modal>
  );
};

export default InstallAppPopup;
