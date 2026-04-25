function validate(schema) {
  return async (req, _res, next) => {
    try {
      req.validated = await schema.parseAsync({
        body: req.body,
        params: req.params,
        query: req.query
      });
      next();
    } catch (error) {
      next(error);
    }
  };
}

module.exports = { validate };
