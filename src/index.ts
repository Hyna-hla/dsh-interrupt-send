// dsh-interrupt-send — host half. No host logic: this stub only keeps the
// composition row valid so the client bundle mounts (dsh-ambience pattern).
export const name = 'dsh-interrupt-send'

// Arrow function on purpose: cordis 4 treats a prototype-bearing function
// declaration as a class constructor.
export const apply = () => {}
