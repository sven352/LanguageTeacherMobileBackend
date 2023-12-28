const errorHandler = (err, req, res, next) => {
    console.error(err);
    res.status(500).send({ error: 'An internal error occurred' });
};

export default errorHandler;
