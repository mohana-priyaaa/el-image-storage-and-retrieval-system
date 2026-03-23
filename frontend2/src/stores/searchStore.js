async function getMachineSyncStatus(machineType) {
  try {
    const apiBase = import.meta.env.VITE_BACKEND_URL || 'http://172.18.7.24:8989'
    const response = await fetch(`${apiBase}/machine-sync-status/${machineType}/`);
    
    if (!response.ok) {
      throw new Error(`Error ${response.status}: ${response.statusText}`);
    }

    const data = await response.json();
    // console.log("Machine Sync Status:", data);

    return data;

  } catch (error) {
    console.error("Failed to fetch machine sync status:", error);
  }
}





export {getMachineSyncStatus};