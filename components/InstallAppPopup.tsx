import React from 'react';
import Modal from './ui/Modal';
import { useInstallPrompt } from '../hooks/useInstallPrompt';

const InstallAppPopup: React.FC = () => {
  const { shouldShowPopup, isIOS, promptInstall, dismiss } = useInstallPrompt();
  if (!shouldShowPopup) return null;

  const install = async () => {
    if (!(await promptInstall())) dismiss();
  };

  return (
    <Modal title="Keep Food-Hunt on your phone" onClose={dismiss}>
      <p>It opens faster, works offline, and sits next to your other apps.</p>
      {isIOS ? (
        <ol style={{ margin: 0, paddingLeft: 22 }}>
          <li>Tap the <b>Share</b> button in Safari</li>
          <li>Scroll down and tap <b>Add to Home Screen</b></li>
          <li>Tap <b>Add</b></li>
        </ol>
      ) : (
        <button className="btn wide" onClick={install}>Install</button>
      )}
      <button className="btn line wide" onClick={dismiss}>Maybe later</button>
    </Modal>
  );
};

export default InstallAppPopup;
