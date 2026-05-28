"""Export OpenAPI schema."""

import json
from musclebuilder.main import app

if __name__ == "__main__":
    print(json.dumps(app.openapi(), indent=2))
