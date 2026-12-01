export function notFound(_request, response) {
  response.status(404).json({ error: 'The requested resource was not found.' });
}

export function handleError(error, _request, response, _next) {
  if (!error.status || error.status >= 500) console.error(error);
  response.status(error.status || 500).json({
    error: error.status ? error.message : 'Something went wrong. Please try again.',
  });
}

