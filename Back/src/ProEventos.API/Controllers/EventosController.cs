using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using ProEventos.API.Data;
using ProEventos.API.Models;

namespace ProEventos.API.Controllers    
{
    [ApiController]
    [Route("api/[controller]")]
    public class EventosController : ControllerBase
    {
        private readonly DataContext _context;

        public EventosController(DataContext context) 
        {
            _context = context;
        }

        [HttpGet]
        public IActionResult Get()
        {
            try
            {
                var eventos = _context.Eventos.ToList();
                return Ok(eventos);
            }
            catch (Exception ex)
            {
                return BadRequest($"Erro ao buscar eventos: {ex.Message}");
            }
        }

        [HttpGet("{id}")]
        public IActionResult GetById(int id)
        {
            try
            {
                var evento = _context.Eventos.FirstOrDefault(e => e.Id == id);
                if (evento == null)
                    return NotFound("Evento não encontrado");
                
                return Ok(evento);
            }
            catch (Exception ex)            
            {
                return BadRequest($"Erro ao buscar evento: {ex.Message}");
            }
        }

        [HttpPost]
        public IActionResult Post(Evento evento)
        {
            try
            {
                _context.Eventos.Add(evento);
                _context.SaveChanges();
                return Ok(evento);
            }
            catch (Exception ex)
            {
                return BadRequest($"Erro ao criar evento: {ex.Message}");
            }
        }

        [HttpPut("{id}")]
        public IActionResult Put(int id, Evento evento)
        {
            try
            {
                var eventoDb = _context.Eventos.AsNoTracking().FirstOrDefault(e => e.Id == id);
                if (eventoDb == null)
                    return NotFound("Evento não encontrado");

                evento.Id = id;
                _context.Eventos.Update(evento);
                _context.SaveChanges();
                return Ok(evento);
            }
            catch (Exception ex)
            {
                return BadRequest($"Erro ao atualizar evento: {ex.Message}");
            }
        }

        [HttpDelete("{id}")]
        public IActionResult Delete(int id)
        {
            try
            {
                var evento = _context.Eventos.FirstOrDefault(e => e.Id == id);
                if (evento == null)
                    return NotFound("Evento não encontrado");

                _context.Eventos.Remove(evento);
                _context.SaveChanges();
                return Ok(new { message = "Evento deletado com sucesso" });
            }
            catch (Exception ex)
            {
                return BadRequest($"Erro ao deletar evento: {ex.Message}");
            }
        }
    }
}