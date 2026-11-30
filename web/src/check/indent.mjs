/** The tabs a new line after this one starts with. */
export const indent = (line) => line.match(/^\t*/)[0] + (/\{\s*$/.test(line) ? '\t' : '')
