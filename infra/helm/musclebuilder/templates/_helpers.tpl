{{- define "mb.name" -}}
{{- .Release.Name -}}
{{- end -}}

{{- define "mb.labels" -}}
app.kubernetes.io/part-of: musclebuilder
app.kubernetes.io/managed-by: {{ .Release.Service }}
helm.sh/chart: {{ .Chart.Name }}-{{ .Chart.Version }}
{{- end -}}

{{- define "mb.apiImage" -}}
{{ .Values.image.registry }}/{{ .Values.image.repository }}/api:{{ .Values.image.apiTag }}
{{- end -}}

{{- define "mb.webImage" -}}
{{ .Values.image.registry }}/{{ .Values.image.repository }}/web:{{ .Values.image.webTag }}
{{- end -}}

{{- define "mb.secretName" -}}
{{- if .Values.secrets.existingSecret -}}
{{ .Values.secrets.existingSecret }}
{{- else -}}
{{ .Release.Name }}-secrets
{{- end -}}
{{- end -}}

{{/* Render a value that may contain {{ .Release.Name }} templating (used for connection URLs). */}}
{{- define "mb.tpl" -}}
{{- tpl . $ -}}
{{- end -}}
