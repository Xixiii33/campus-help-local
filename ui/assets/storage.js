let db;
let revision = 0;
let changing = false;

function useSnapshot(snapshot) {
  revision = snapshot.revision;
  db = snapshot.state ?? createDemo();
}

async function readLocal() {
  const response = await fetch('/api/state', { cache: 'no-store' });
  if (!response.ok) throw new Error('Read failed');
  useSnapshot(await response.json());
}

async function save() {
  try {
    const response = await fetch('/api/state', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ revision, state: db })
    });
    if (response.status === 409) {
      useSnapshot(await response.json());
      showToast('另一窗口更新了数据，请刷新后再试。');
      return false;
    }
    if (!response.ok) throw new Error('Write failed');
    revision = (await response.json()).revision;
    return true;
  } catch {
    showToast('未保存，请检查本机应用窗口，再试一次。');
    return false;
  }
}

async function withLocalData(action) {
  if (changing) return;
  changing = true;
  try {
    await readLocal();
    await action();
  } catch (error) {
    console.error(error);
    showToast('无法读取本机数据，请确认应用仍在运行。');
  } finally {
    changing = false;
  }
}

