// Jest has no native module for this.
let current: string | null = null;

export const supportsAlternateIcons = true;
export const getAppIconName = () => current;
export const setAlternateAppIcon = async (name: string | null) => (current = name);
