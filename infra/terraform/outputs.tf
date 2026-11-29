output "ec2_public_ip" {
  description = "Public IPv4 address of the deployed VoyageCraft server"
  value       = aws_instance.voyagecraft_server.public_ip
}

output "ec2_public_dns" {
  description = "Public DNS hostname of the VoyageCraft EC2 instance"
  value       = aws_instance.voyagecraft_server.public_dns
}

output "application_url" {
  description = "VoyageCraft Web Application Entrypoint (Port 80 via Caddy Reverse Proxy)"
  value       = "http://${aws_instance.voyagecraft_server.public_ip}"
}

output "api_gateway_url" {
  description = "Direct Spring Cloud API Gateway URL (Port 8080)"
  value       = "http://${aws_instance.voyagecraft_server.public_ip}:8080"
}
