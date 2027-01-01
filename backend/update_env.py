with open('d:\\KSL\\backend\\.env', 'r') as f:
    content = f.read()

content = content.replace(
    'postgres:postgres@localhost:5432/csl_dictionary',
    'postgres:YOUR_POSTGRES_PASSWORD@localhost:5432/csl_dictionary'
)

with open('d:\\KSL\\backend\\.env', 'w') as f:
    f.write(content)

print("Updated .env file")