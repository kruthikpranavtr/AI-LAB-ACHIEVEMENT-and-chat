/** Treat user text as plain text inside a RegExp. */
module.exports = (value) => String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
