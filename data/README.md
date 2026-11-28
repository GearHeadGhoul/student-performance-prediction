# Data

`student_performance.csv` is the only data source for the project. Every statistic, chart and model is computed from
it, and nothing in the code generates or substitutes synthetic rows.

The column schema is in the [project README](../README.md#dataset). To use a different file, set `STUDENT_DATA_PATH`.
If the file is missing, the API starts anyway, returns `503` for data endpoints, and the dashboard says the dataset is
unavailable.
